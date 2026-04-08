const { USER_CONTEXT } = require('@/config/env');

const DB = require('@/utils/dbClass.util');

const { slugify } = require('@/helpers/general.helper');

const TermsRepository = require('./terms.repository');

class TermTypeRepository {
  constructor(options = {}) {
    this.typeSlug = options.typeSlug || null;
    this.defaultLimit = options.defaultLimit ?? 1000;
    this.strict = options.strict ?? true;
    this.termsRepo = new TermsRepository();
  }

  // region: Private helpers
  #ensureTypeSlug(typeSlug) {
    const slug = typeSlug || this.typeSlug;
    if (this.strict && (!slug || String(slug).trim() === '')) {
      throw new Error('TERM_TYPE_SLUG_REQUIRED');
    }
    return slug;
  }

  async #getDescendantIDs(rootID, typeSlug) {
    const visitQueue = [];
    const collected = new Set();

    if (!rootID) return [];

    visitQueue.push(rootID);
    collected.add(rootID);

    while (visitQueue.length > 0) {
      const batch = visitQueue.splice(0, visitQueue.length);
      const placeholders = batch.map(() => '?').join(',');

      const children = await DB.get(
        {
          select: 'ID',
          from: 'term_type',
          where: `(trashed_at IS NULL OR trashed_at = 0) AND term_type_slug = ? AND ref_term_type_id IN (${placeholders})`,
          orderBy: 'ID ASC',
        },
        [typeSlug, ...batch]
      );

      if (Array.isArray(children) && children.length > 0) {
        for (const child of children) {
          const childId = child.ID;
          if (!collected.has(childId)) {
            collected.add(childId);
            visitQueue.push(childId);
          }
        }
      }
    }

    return Array.from(collected);
  }

  #transformDescriptionRows(rows, options = {}) {
    const { removeDescription = false } = options;

    const parseDesc = (val) => {
      if (!val) return null;
      if (typeof val === 'object') return val;
      try {
        return JSON.parse(val);
      } catch {
        return null;
      }
    };

    if (Array.isArray(rows)) {
      return rows.map((row) => {
        const desc = parseDesc(row.description);
        const leadImage = desc?.leadImage || desc?.imageURL || '';
        const images = Array.isArray(desc?.images) ? desc.images : [];
        const details = desc?.details || '';
        const next = { ...row, leadImage, images, details };
        if (removeDescription) delete next.description;
        return next;
      });
    }

    if (rows && typeof rows === 'object') {
      const desc = parseDesc(rows.description);
      const leadImage = desc?.leadImage || desc?.imageURL || '';
      const images = Array.isArray(desc?.images) ? desc.images : [];
      const details = desc?.details || '';
      const next = { ...rows, leadImage, images, details };
      if (removeDescription) delete next.description;
      return next;
    }

    return rows;
  }

  #serializeDescription(desc) {
    if (!desc) return null;
    if (typeof desc === 'string') return desc;
    try {
      const json = JSON.stringify(desc);
      return json?.length ? json : null;
    } catch (e) {
      return null;
    }
  }

  async #assertUniqueTermType(termID, termTypeSlug, refTermTypeID = null, excludeId = null) {
    if (!termID || !termTypeSlug) {
      return { ok: false, reason: 'MISSING_FIELDS' };
    }

    const hasRootParent = refTermTypeID === null || Number(refTermTypeID) === 0;
    let whereRefPart = hasRootParent ? '(ref_term_type_id IS NULL OR ref_term_type_id = 0)' : 'ref_term_type_id = ?';

    let sql = `term_id = ? AND term_type_slug = ? AND ${whereRefPart} AND (trashed_at IS NULL OR trashed_at = 0)`;
    const params = [termID, termTypeSlug];

    if (!hasRootParent) {
      params.push(Number(refTermTypeID));
    }

    if (excludeId) {
      sql += ` AND ID != ?`;
      params.push(excludeId);
    }

    const existing = await DB.find(
      {
        select: 'ID',
        from: 'term_type',
        where: sql,
      },
      params
    );

    if (existing && Object.keys(existing).length > 0) {
      return { ok: false, reason: 'TERMTYPE_DUPLICATE' };
    }

    return { ok: true };
  }

  // region: Getters
  async getList(params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);
    const {
      parentId = null,
      parentSlug = null,
      status = 1,
      search = '',
      offset = 0,
      records = this.defaultLimit,
      orderBy = 'tt.priority, tt.ID',
      groupBy = 'tt.ID',
      transform = false,
      removeDescription = false,
    } = params;

    let tableStr = `terms t JOIN term_type tt ON t.ID = tt.term_id AND tt.term_type_slug = ?`;
    let whereStr = `(tt.trashed_at IS NULL OR tt.trashed_at = 0)`;
    const paramsArr = [typeSlug];

    if (typeof status === 'number') {
      whereStr += ` AND tt.status = ?`;
      paramsArr.push(status);
    }

    if (parentId && Number(parentId) > 0) {
      whereStr += ` AND tt.ref_term_type_id = ?`;
      paramsArr.push(Number(parentId));
      tableStr += ` INNER JOIN term_type ptt ON (ptt.ID = tt.ref_term_type_id) INNER JOIN terms pt ON pt.ID = ptt.term_id`;
    } else if (parentSlug && String(parentSlug).trim() !== '') {
      whereStr += ` AND pt.slug = ?`;
      paramsArr.push(String(parentSlug).trim());
      tableStr += ` INNER JOIN term_type ptt ON (ptt.ID = tt.ref_term_type_id) INNER JOIN terms pt ON pt.ID = ptt.term_id`;
    } else {
      whereStr += ` AND (tt.ref_term_type_id = 0 OR tt.ref_term_type_id IS NULL)`;
    }

    if (search && String(search).trim() !== '') {
      const q = `%${String(search).trim().toLowerCase()}%`;
      whereStr += ` AND (LOWER(t.term_text) LIKE ? OR LOWER(t.term_label) LIKE ?)`;
      paramsArr.push(q, q);
    }

    const rows = await DB.get(
      {
        select:
          'tt.ID, t.term_text AS text, t.term_label AS label, t.slug, t.lng AS language, tt.priority, tt.status, tt.description, tt.created_at, tt.is_system_default as isSystemDefault',
        from: tableStr,
        where: whereStr,
        groupBy,
        orderBy,
        limit: `${offset}, ${records}`,
      },
      paramsArr
    );

    return transform ? this.#transformDescriptionRows(rows, { removeDescription }) : rows;
  }

  async findById(id, params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);

    const row = await DB.find(
      {
        select:
          'tt.ID, t.term_text AS text, t.term_label AS label, t.slug, t.lng AS language, tt.priority, tt.status, tt.description, tt.created_at, tt.is_system_default as isSystemDefault',
        from: `terms t JOIN term_type tt ON t.ID = tt.term_id AND tt.term_type_slug = ?`,
        where: `(tt.trashed_at IS NULL OR tt.trashed_at = 0) AND tt.ID = ?`,
        groupBy: 'tt.ID',
        orderBy: 'tt.ID DESC',
      },
      [typeSlug, id]
    );

    return params.transform ? this.#transformDescriptionRows(row, { removeDescription: params.removeDescription === true }) : row;
  }

  async findByTermId(termID, params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);

    const row = await DB.find(
      {
        select:
          'tt.ID, t.term_text AS text, t.term_label AS label, t.slug, t.lng AS language, tt.priority, tt.status, tt.description, tt.created_at, tt.is_system_default as isSystemDefault',
        from: `terms t JOIN term_type tt ON t.ID = tt.term_id AND tt.term_type_slug = ?`,
        where: `(tt.trashed_at IS NULL OR tt.trashed_at = 0) AND tt.term_id = ?`,
        groupBy: 'tt.ID',
        orderBy: 'tt.ID DESC',
      },
      [typeSlug, termID]
    );

    return params.transform ? this.#transformDescriptionRows(row, { removeDescription: params.removeDescription === true }) : row;
  }

  async findBySlug(slug, params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);

    const row = await DB.find({
      select:
        'tt.ID, t.term_text AS text, t.term_label AS label, t.slug, t.lng AS language, tt.priority, tt.status, tt.description, tt.created_at, tt.is_system_default as isSystemDefault',
      from: `terms t JOIN term_type tt ON t.ID = tt.term_id AND tt.term_type_slug = '${typeSlug}'`,
      where: `(tt.trashed_at IS NULL OR tt.trashed_at = 0) AND t.slug = '${slug}'`,
      groupBy: 'tt.ID',
      orderBy: 'tt.ID DESC',
    });

    return params.transform ? this.#transformDescriptionRows(row, { removeDescription: params.removeDescription === true }) : row;
  }

  // region: Mutations
  async create(options = {}) {
    const typeSlug = this.#ensureTypeSlug(options.typeSlug);
    const {
      name,
      nameLng = null,
      termID = 0,
      refTermTypeID = null,
      priority = 0,
      status = 1,
      description = null,
      imageURL = '',
      iconKey = 'imageURL',
      saveInBody = true,
      viewType,
      isSystemDefault = 0,
    } = options;

    return await DB.transaction(async (tx) => {
      let termIdentifier = termID;

      if (!termIdentifier || Number(termIdentifier) === 0) {
        if (!name || String(name).trim() === '') {
          throw new Error('NAME_REQUIRED_FOR_NEW_TERM');
        }

        const termSlug = slugify(name);
        const termRes = await tx.executeQuery('INSERT INTO terms (term_text, term_label, slug, lng) VALUES (?, ?, ?, ?)', [
          name,
          nameLng,
          termSlug,
          'en',
        ]);
        termIdentifier = termRes.insertId;
      }

      const dupCheck = await this.#assertUniqueTermType(termIdentifier, typeSlug, refTermTypeID);
      if (!dupCheck.ok) {
        throw new Error(dupCheck.reason);
      }

      let descObj = description && typeof description === 'object' ? { ...description } : {};
      if (imageURL) descObj[iconKey === 'imageURL' ? 'imageURL' : 'icon'] = imageURL;
      if (viewType) descObj.viewType = viewType;

      const descSerialized = this.#serializeDescription(
        saveInBody && descObj.body ? { ...descObj, body: descObj.body } : Object.keys(descObj).length ? descObj : null
      );

      const insertRes = await tx.executeQuery(
        'INSERT INTO term_type (term_id, term_type_slug, priority, status, description, ref_term_type_id, is_system_default, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [termIdentifier, typeSlug, priority, status, descSerialized, refTermTypeID, isSystemDefault, Math.floor(Date.now() / 1000)]
      );

      return { insertId: insertRes.insertId, termID: termIdentifier };
    });
  }

  async update(options = {}) {
    const typeSlug = this.#ensureTypeSlug(options.typeSlug);
    const {
      ID,
      name,
      nameLng = null,
      termID = 0,
      refTermTypeID = null,
      priority = 0,
      status = 1,
      description = null,
      imageURL = '',
      iconKey = 'imageURL',
      saveInBody = true,
      viewType,
      isSystemDefault = 0,
    } = options;

    if (!ID) throw new Error('ID_REQUIRED');

    return await DB.transaction(async (tx) => {
      const current = await tx.query(
        'SELECT * FROM term_type WHERE ID = ? AND term_type_slug = ? AND (trashed_at IS NULL OR trashed_at = 0)',
        [ID, typeSlug]
      );

      if (!current || current.length === 0) {
        throw new Error('TERM_TYPE_NOT_FOUND');
      }

      const row = current[0];
      let termIdentifier = termID || row.term_id;

      if (name && Number(termID) === 0) {
        const termSlug = slugify(name);
        const exist = await tx.query('SELECT ID FROM terms WHERE slug = ? LIMIT 1', [termSlug]);

        if (exist.length > 0) {
          termIdentifier = exist[0].ID;
          await tx.executeQuery('UPDATE terms SET term_text = ?, term_label = ?, slug = ? WHERE ID = ?', [
            name,
            nameLng,
            termSlug,
            termIdentifier,
          ]);
        } else {
          const termRes = await tx.executeQuery('INSERT INTO terms (term_text, term_label, slug, lng) VALUES (?, ?, ?, ?)', [
            name,
            nameLng,
            termSlug,
            'en',
          ]);
          termIdentifier = termRes.insertId;
        }
      }

      const dupCheck = await this.#assertUniqueTermType(termIdentifier, typeSlug, refTermTypeID || row.ref_term_type_id, ID);
      if (!dupCheck.ok) {
        throw new Error(dupCheck.reason);
      }

      let descObj = description && typeof description === 'object' ? { ...description } : {};
      if (imageURL) descObj[iconKey === 'imageURL' ? 'imageURL' : 'icon'] = imageURL;
      if (viewType) descObj.viewType = viewType;

      const descSerialized = this.#serializeDescription(
        saveInBody && descObj.body ? { ...descObj, body: descObj.body } : Object.keys(descObj).length ? descObj : null
      );

      const setParts = ['term_id = ?', 'priority = ?', 'status = ?', 'ref_term_type_id = ?', 'updated_at = ?'];
      const params = [termIdentifier, priority, status, refTermTypeID || null, Math.floor(Date.now() / 1000)];

      if (descSerialized !== null) {
        setParts.push('description = ?');
        params.push(descSerialized);
      }

      if (typeof isSystemDefault !== 'undefined') {
        setParts.push('is_system_default = ?');
        params.push(isSystemDefault);
      }

      params.push(ID, typeSlug);
      const sql = `UPDATE term_type SET ${setParts.join(', ')} WHERE ID = ? AND term_type_slug = ?`;
      await tx.executeQuery(sql, params);

      return { ID, termID: termIdentifier };
    });
  }

  async updateStatus(ID, status) {
    if (!ID) throw new Error('ID_REQUIRED');

    const result = await DB.executeQuery('UPDATE term_type SET status = ? WHERE ID = ?', [status, ID]);

    if (result.affectedRows === 0) {
      throw new Error('TERM_TYPE_NOT_FOUND');
    }

    return result;
  }

  async updateStatusDeep(ID, status, params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);
    const ids = await this.#getDescendantIDs(ID, typeSlug);

    if (ids.length === 0) return { affectedRows: 0 };

    const placeholders = ids.map(() => '?').join(',');
    const result = await DB.executeQuery(`UPDATE term_type SET status = ? WHERE ID IN (${placeholders})`, [status, ...ids]);

    return result;
  }

  async updatePriority(ID, priority) {
    if (!ID) throw new Error('ID_REQUIRED');

    const result = await DB.executeQuery('UPDATE term_type SET priority = ? WHERE ID = ?', [priority, ID]);

    if (result.affectedRows === 0) {
      throw new Error('TERM_TYPE_NOT_FOUND');
    }

    return result;
  }

  async trash(ID) {
    if (!ID) throw new Error('ID_REQUIRED');

    const result = await DB.executeQuery('UPDATE term_type SET trashed_at = ?, trashed_by = ? WHERE ID = ?', [
      Math.floor(Date.now() / 1000),
      USER_CONTEXT.USER_ID || null,
      ID,
    ]);

    if (result.affectedRows === 0) {
      throw new Error('TERM_TYPE_NOT_FOUND');
    }

    return result;
  }

  async trashDeep(ID, params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);
    const ids = await this.#getDescendantIDs(ID, typeSlug);

    if (ids.length === 0) return { affectedRows: 0 };

    const placeholders = ids.map(() => '?').join(',');
    const result = await DB.executeQuery(`UPDATE term_type SET trashed_at = ?, trashed_by = ? WHERE ID IN (${placeholders})`, [
      Math.floor(Date.now() / 1000),
      USER_CONTEXT.USER_ID || null,
      ...ids,
    ]);

    return result;
  }

  // region: Utility methods
  async getCount(params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);
    const { status = 1, parentId = null } = params;

    let whereStr = `(trashed_at IS NULL OR trashed_at = 0) AND term_type_slug = ?`;
    const paramsArr = [typeSlug];

    if (typeof status === 'number') {
      whereStr += ` AND status = ?`;
      paramsArr.push(status);
    }

    if (parentId && Number(parentId) > 0) {
      whereStr += ` AND ref_term_type_id = ?`;
      paramsArr.push(Number(parentId));
    } else {
      whereStr += ` AND (ref_term_type_id = 0 OR ref_term_type_id IS NULL)`;
    }

    const result = await DB.find(
      {
        select: 'COUNT(*) as count',
        from: 'term_type',
        where: whereStr,
      },
      paramsArr
    );

    return result?.count || 0;
  }

  async getChildren(parentID, params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);
    return await this.getList({
      ...params,
      parentId: parentID,
      typeSlug,
    });
  }

  async getHierarchy(rootID = null, params = {}) {
    const typeSlug = this.#ensureTypeSlug(params.typeSlug);
    const rootItems = await this.getList({
      ...params,
      parentId: rootID,
      typeSlug,
    });

    const hierarchy = [];
    for (const item of rootItems) {
      const children = await this.getHierarchy(item.ID, { ...params, typeSlug });
      hierarchy.push({
        ...item,
        children,
      });
    }

    return hierarchy;
  }
}

module.exports = TermTypeRepository;
