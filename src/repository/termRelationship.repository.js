const DB = require('@/utils/dbClass.util');

class TermRelationshipRepository {
  constructor(options = {}) {
    this.defaultLimit = options.defaultLimit ?? 1000;
  }

  // region: Validation helpers
  async #validateObjectID(objectID) {
    if (!objectID || Number(objectID) <= 0) {
      throw new Error('INVALID_OBJECT_ID');
    }
    return Number(objectID);
  }

  async #validateTermTypeID(termTypeID) {
    if (!termTypeID || Number(termTypeID) <= 0) {
      throw new Error('INVALID_TERM_TYPE_ID');
    }
    return Number(termTypeID);
  }

  async #validateTermTypeIDs(termTypeIDs) {
    if (!Array.isArray(termTypeIDs) || termTypeIDs.length === 0) {
      throw new Error('TERM_TYPE_IDS_REQUIRED');
    }

    const validIDs = termTypeIDs.map((id) => Number(id)).filter((id) => !isNaN(id) && id > 0);

    if (validIDs.length === 0) {
      throw new Error('NO_VALID_TERM_TYPE_IDS');
    }

    return validIDs;
  }

  // region: Getters
  async getAssigned(objectID, options = {}) {
    const validatedObjectID = await this.#validateObjectID(objectID);
    const { includeTermData = true, status = 1, orderBy = 'tr.termOrder ASC, tr.termTypeID ASC' } = options;

    const whereParts = ['tr.object_id = ?'];
    const params = [validatedObjectID];

    if (typeof status === 'number') {
      whereParts.push('tr.status = ?');
      params.push(status);
    }

    const select = includeTermData
      ? 'tr.object_id as objectID, tr.term_type_id as termTypeID, tr.term_order as termOrder, tr.status, tt.term_type_slug as termTypeSlug, t.term_text as termText, t.slug, t.term_label as termLabel'
      : 'tr.object_id as objectID, tr.term_type_id as termTypeID, tr.term_order as termOrder, tr.status';

    const from = includeTermData
      ? 'term_relationships tr JOIN term_type tt ON tt.ID = tr.term_type_id JOIN terms t ON t.ID = tt.term_id'
      : 'term_relationships tr';

    return await DB.get(
      {
        select,
        from,
        where: whereParts.join(' AND '),
        orderBy,
      },
      params
    );
  }

  async getByTermType(termTypeID, options = {}) {
    const validatedTermTypeID = await this.#validateTermTypeID(termTypeID);
    const { status = 1, orderBy = 'tr.term_order ASC, tr.object_id ASC' } = options;

    const whereParts = ['tr.term_type_id = ?'];
    const params = [validatedTermTypeID];

    if (typeof status === 'number') {
      whereParts.push('tr.status = ?');
      params.push(status);
    }

    return await DB.get(
      {
        select: 'tr.object_id as objectID, tr.term_type_id as termTypeID, tr.term_order as termOrder, tr.status',
        from: 'term_relationships tr',
        where: whereParts.join(' AND '),
        orderBy,
      },
      params
    );
  }

  async getByObjectAndTermType(objectID, termTypeID, options = {}) {
    const validatedObjectID = await this.#validateObjectID(objectID);
    const validatedTermTypeID = await this.#validateTermTypeID(termTypeID);
    const { status = 1 } = options;

    const whereParts = ['tr.object_id = ?', 'tr.term_type_id = ?'];
    const params = [validatedObjectID, validatedTermTypeID];

    if (typeof status === 'number') {
      whereParts.push('tr.status = ?');
      params.push(status);
    }

    return await DB.find(
      {
        select: 'tr.object_id as objectID, tr.term_type_id as termTypeID, tr.term_order as termOrder, tr.status',
        from: 'term_relationships tr',
        where: whereParts.join(' AND '),
      },
      params
    );
  }

  async getCount(objectID, options = {}) {
    const validatedObjectID = await this.#validateObjectID(objectID);
    const { status = 1 } = options;

    const whereParts = ['tr.object_id = ?'];
    const params = [validatedObjectID];

    if (typeof status === 'number') {
      whereParts.push('tr.status = ?');
      params.push(status);
    }

    const result = await DB.find(
      {
        select: 'COUNT(*) as count',
        from: 'term_relationships tr',
        where: whereParts.join(' AND '),
      },
      params
    );

    return result?.count || 0;
  }

  // region: Mutations
  async assign(objectID, items = []) {
    const validatedObjectID = await this.#validateObjectID(objectID);

    if (!Array.isArray(items) || items.length === 0) {
      return { affectedRows: 0 };
    }

    return await DB.transaction(async (tx) => {
      let affected = 0;

      for (const item of items) {
        const termTypeID = await this.#validateTermTypeID(item.termTypeID);
        const termOrder = Number(item.termOrder ?? 0);
        const status = Number(item.status ?? 1);

        const sql = `INSERT INTO term_relationships (object_id, term_type_id, term_order, status)
                     VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE term_order = VALUES(term_order), status = VALUES(status)`;

        const res = await tx.executeQuery(sql, [validatedObjectID, termTypeID, termOrder, status]);
        affected += res.affectedRows ?? 0;
      }

      return { affectedRows: affected };
    });
  }

  async assignSingle(objectID, termTypeID, options = {}) {
    const validatedObjectID = await this.#validateObjectID(objectID);
    const validatedTermTypeID = await this.#validateTermTypeID(termTypeID);
    const { termOrder = 0, status = 1 } = options;

    return await DB.executeQuery(
      'INSERT INTO term_relationships (object_id, term_type_id, term_order, status) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE term_order = VALUES(term_order), status = VALUES(status)',
      [validatedObjectID, validatedTermTypeID, termOrder, status]
    );
  }

  async unassign(objectID, termTypeIDs) {
    const validatedObjectID = await this.#validateObjectID(objectID);

    if (!termTypeIDs && termTypeIDs !== 0) {
      return { affectedRows: 0 };
    }

    const ids = Array.isArray(termTypeIDs) ? await this.#validateTermTypeIDs(termTypeIDs) : [await this.#validateTermTypeID(termTypeIDs)];

    if (ids.length === 0) {
      return { affectedRows: 0 };
    }

    const placeholders = ids.map(() => '?').join(',');
    const result = await DB.executeQuery(`DELETE FROM term_relationships WHERE object_id = ? AND term_type_id IN (${placeholders})`, [
      validatedObjectID,
      ...ids,
    ]);

    return { affectedRows: result.affectedRows ?? 0 };
  }

  async unassignAll(objectID) {
    const validatedObjectID = await this.#validateObjectID(objectID);

    const result = await DB.executeQuery('DELETE FROM term_relationships WHERE object_id = ?', [validatedObjectID]);

    return { affectedRows: result.affectedRows ?? 0 };
  }

  async reorder(objectID, updates = []) {
    const validatedObjectID = await this.#validateObjectID(objectID);

    if (!Array.isArray(updates) || updates.length === 0) {
      return { affectedRows: 0 };
    }

    return await DB.transaction(async (tx) => {
      let affected = 0;

      for (const update of updates) {
        const termTypeID = await this.#validateTermTypeID(update.termTypeID);
        const termOrder = Number(update.termOrder);

        if (isNaN(termOrder)) {
          continue;
        }

        const result = await tx.executeQuery('UPDATE term_relationships SET term_order = ? WHERE object_id = ? AND term_type_id = ?', [
          termOrder,
          validatedObjectID,
          termTypeID,
        ]);

        affected += result.affectedRows ?? 0;
      }

      return { affectedRows: affected };
    });
  }

  async updateStatus(objectID, termTypeID, status) {
    const validatedObjectID = await this.#validateObjectID(objectID);
    const validatedTermTypeID = await this.#validateTermTypeID(termTypeID);

    const result = await DB.executeQuery('UPDATE term_relationships SET status = ? WHERE object_id = ? AND term_type_id = ?', [
      status,
      validatedObjectID,
      validatedTermTypeID,
    ]);

    if (result.affectedRows === 0) {
      throw new Error('RELATIONSHIP_NOT_FOUND');
    }

    return result;
  }

  async updateStatusBulk(objectID, termTypeIDs, status) {
    const validatedObjectID = await this.#validateObjectID(objectID);
    const validatedTermTypeIDs = await this.#validateTermTypeIDs(termTypeIDs);

    const placeholders = validatedTermTypeIDs.map(() => '?').join(',');
    const result = await DB.executeQuery(
      `UPDATE term_relationships SET status = ? WHERE object_id = ? AND term_type_id IN (${placeholders})`,
      [status, validatedObjectID, ...validatedTermTypeIDs]
    );

    return result;
  }

  // region: Utility methods
  async exists(objectID, termTypeID) {
    const validatedObjectID = await this.#validateObjectID(objectID);
    const validatedTermTypeID = await this.#validateTermTypeID(termTypeID);

    const result = await DB.find(
      {
        select: '1',
        from: 'term_relationships',
        where: 'object_id = ? AND term_type_id = ?',
      },
      [validatedObjectID, validatedTermTypeID]
    );

    return !!result;
  }

  async getNextOrder(objectID) {
    const validatedObjectID = await this.#validateObjectID(objectID);

    const result = await DB.find(
      {
        select: 'MAX(term_order) as maxOrder',
        from: 'term_relationships',
        where: 'object_id = ?',
      },
      [validatedObjectID]
    );

    return (result?.maxOrder || 0) + 1;
  }

  async getByObjectRange(objectIDs, options = {}) {
    if (!Array.isArray(objectIDs) || objectIDs.length === 0) {
      return [];
    }

    const validObjectIDs = objectIDs.map((id) => Number(id)).filter((id) => !isNaN(id) && id > 0);

    if (validObjectIDs.length === 0) {
      return [];
    }

    const { includeTermData = true, status = 1, orderBy = 'tr.term_order ASC, tr.term_type_id ASC' } = options;

    const whereParts = [`tr.object_id IN (${validObjectIDs.map(() => '?').join(',')})`];
    const params = [...validObjectIDs];

    if (typeof status === 'number') {
      whereParts.push('tr.status = ?');
      params.push(status);
    }

    const select = includeTermData
      ? 'tr.object_id as objectID, tr.term_type_id as termTypeID, tr.term_order as termOrder, tr.status, tt.term_type_slug as termTypeSlug, t.term_text as termText, t.slug, t.term_label as termLabel'
      : 'tr.object_id as objectID, tr.term_type_id as termTypeID, tr.term_order as termOrder, tr.status';

    const from = includeTermData
      ? 'term_relationships tr JOIN term_type tt ON tt.ID = tr.term_type_id JOIN terms t ON t.ID = tt.term_id'
      : 'term_relationships tr';

    return await DB.get(
      {
        select,
        from,
        where: whereParts.join(' AND '),
        orderBy,
      },
      params
    );
  }

  async getStatistics(objectID) {
    const validatedObjectID = await this.#validateObjectID(objectID);

    const result = await DB.find(
      {
        select: `
        COUNT(*) as total,
        SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 0 THEN 1 ELSE 0 END) as inactive,
        MAX(term_order) as maxOrder,
        MIN(term_order) as minOrder
      `,
        from: 'term_relationships',
        where: 'object_id = ?',
      },
      [validatedObjectID]
    );

    return (
      result || {
        total: 0,
        active: 0,
        inactive: 0,
        maxOrder: 0,
        minOrder: 0,
      }
    );
  }
}

module.exports = TermRelationshipRepository;
