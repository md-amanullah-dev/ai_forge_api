const DB = require('@/utils/dbClass.util');

const { slugify } = require('@/helpers/general.helper');

const TermModel = require('@/model/core/terms.model');

class TermsRepository {
  constructor(options = {}) {
    this.defaultLimit = options.defaultLimit ?? 1000;
  }

  // region: Validation helpers
  async #assertUniqueTerm(name, excludeId = null) {
    if (!name || String(name).trim() === '') {
      return { ok: false, reason: 'EMPTY_NAME' };
    }

    const normalizedName = String(name).trim().toLowerCase();
    const slug = slugify(name);

    let whereClause = `(LOWER(term_text) = ? OR LOWER(slug) = ?)`;
    const params = [normalizedName, slug];

    if (excludeId) {
      whereClause += ` AND ID != ?`;
      params.push(excludeId);
    }

    const existing = await DB.find(
      {
        select: 'ID, term_text as termText, slug',
        from: 'terms',
        where: whereClause,
      },
      params
    );

    if (existing && Object.keys(existing).length > 0) {
      return { ok: false, reason: 'TERM_ALREADY_EXISTS', existing };
    }

    return { ok: true };
  }

  // region: Getters
  async getList(params = {}) {
    const { search = '', language = 'en', status = 1, offset = 0, records = this.defaultLimit, orderBy = 'ID DESC' } = params;

    let whereStr = '1=1';
    const paramsArr = [];

    if (search && String(search).trim() !== '') {
      const searchTerm = `%${String(search).trim().toLowerCase()}%`;
      whereStr += ` AND (LOWER(term_text) LIKE ? OR LOWER(term_label) LIKE ? OR LOWER(slug) LIKE ?)`;
      paramsArr.push(searchTerm, searchTerm, searchTerm);
    }

    if (language && String(language).trim() !== '') {
      whereStr += ` AND lng = ?`;
      paramsArr.push(language);
    }

    return await DB.get(
      {
        select: 'ID, term_text as termText, term_label as termLabel, slug, lng, ref_term_id as refTermID',
        from: 'terms',
        where: whereStr,
        orderBy,
        limit: `${offset}, ${records}`,
      },
      paramsArr
    );
  }

  async findById(id) {
    if (!id || Number(id) <= 0) return null;

    return await DB.find(
      {
        select: 'ID, term_text as termText, term_label as termLabel, slug, lng, ref_term_id as refTermID',
        from: 'terms',
        where: 'ID = ?',
      },
      [id]
    );
  }

  async findBySlug(slug) {
    if (!slug || String(slug).trim() === '') return null;

    return await DB.find(
      {
        select: 'ID, term_text as termText, term_label as termLabel, slug, lng, ref_term_id as refTermID',
        from: 'terms',
        where: 'slug = ?',
      },
      [slug]
    );
  }

  async findByName(name) {
    if (!name || String(name).trim() === '') return null;

    const normalizedName = String(name).trim().toLowerCase();
    const slug = slugify(name);

    return await DB.find(
      {
        select: 'ID, term_text as termText, term_label as termLabel, slug, lng, ref_term_id as refTermID',
        from: 'terms',
        where: '(LOWER(term_text) = ? OR LOWER(slug) = ?)',
      },
      [normalizedName, slug]
    );
  }

  async checkNameExists(name, excludeId = null) {
    const result = await this.#assertUniqueTerm(name, excludeId);
    return !result.ok;
  }

  // region: Mutations
  async create(data) {
    const { termText, termLabel = null, slug = null, lng = 'en', refTermID = null } = data;

    if (!termText || String(termText).trim() === '') {
      throw new Error('TERM_TEXT_REQUIRED');
    }

    const uniqueCheck = await this.#assertUniqueTerm(termText);
    if (!uniqueCheck.ok) {
      throw new Error(uniqueCheck.reason);
    }

    const termSlug = slug || slugify(termText);

    return await DB.executeQuery('INSERT INTO terms (term_text, term_label, slug, lng, ref_term_id) VALUES (?, ?, ?, ?, ?)', [
      termText,
      termLabel,
      termSlug,
      lng,
      refTermID,
    ]);
  }

  async update(id, data) {
    if (!id || Number(id) <= 0) {
      throw new Error('INVALID_ID');
    }

    const { termText, termLabel = null, slug = null, lng = 'en', refTermID = null } = data;

    if (!termText || String(termText).trim() === '') {
      throw new Error('TERM_TEXT_REQUIRED');
    }

    const uniqueCheck = await this.#assertUniqueTerm(termText, id);
    if (!uniqueCheck.ok) {
      throw new Error(uniqueCheck.reason);
    }

    const termSlug = slug || slugify(termText);

    const result = await DB.executeQuery(
      'UPDATE terms SET term_text = ?, term_label = ?, slug = ?, lng = ?, ref_term_id = ? WHERE ID = ?',
      [termText, termLabel, termSlug, lng, refTermID, id]
    );

    if (result.affectedRows === 0) {
      throw new Error('TERM_NOT_FOUND');
    }

    return result;
  }

  async delete(id) {
    if (!id || Number(id) <= 0) {
      throw new Error('INVALID_ID');
    }

    const result = await DB.executeQuery('DELETE FROM terms WHERE ID = ?', [id]);

    if (result.affectedRows === 0) {
      throw new Error('TERM_NOT_FOUND');
    }

    return result;
  }

  // region: Utility methods
  async getCount(params = {}) {
    const { search = '', language = 'en' } = params;

    let whereStr = '1=1';
    const paramsArr = [];

    if (search && String(search).trim() !== '') {
      const searchTerm = `%${String(search).trim().toLowerCase()}%`;
      whereStr += ` AND (LOWER(term_text) LIKE ? OR LOWER(term_label) LIKE ? OR LOWER(slug) LIKE ?)`;
      paramsArr.push(searchTerm, searchTerm, searchTerm);
    }

    if (language && String(language).trim() !== '') {
      whereStr += ` AND lng = ?`;
      paramsArr.push(language);
    }

    const result = await DB.find(
      {
        select: 'COUNT(*) as count',
        from: 'terms',
        where: whereStr,
      },
      paramsArr
    );

    return result?.count || 0;
  }

  async getByLanguage(language) {
    return await this.getList({ language, records: 10000 });
  }

  async getRelatedTerms(termId) {
    if (!termId || Number(termId) <= 0) return [];

    return await DB.get(
      {
        select: 'ID, term_text as termText, term_label as termLabel, slug, lng',
        from: 'terms',
        where: 'ref_term_id = ?',
      },
      [termId]
    );
  }
}

module.exports = TermsRepository;
