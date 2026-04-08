const { HttpStatus, MessageCode } = require('@/types/enums');

const DB = require('@/utils/dbFunctions.util');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('TermsHelper');

const { slugify } = require('./general.helper');

class TermsHelper {
  static async getTermTypeIDWithTerm(termText = null, termTypeSlug = null) {
    if (termText == null || termText.trim() == '' || termTypeSlug == null || termTypeSlug.trim() == '') {
      return 0;
    }
    let ttSql = `SELECT tt.term_type_id as termTypeId
    FROM term_type tt
    INNER JOIN terms t ON t.term_id = tt.term_id
    WHERE t.term_text = "${termText.trim()}" AND tt.term_type_slug = "${termTypeSlug.trim()}" AND (tt.trashed_at IS NULL OR tt.trashed_at = 0)
    GROUP BY tt.term_type_id`;
    let ttResult = await DB.execute(ttSql);
    if (ttResult.error) {
      logger.error('Error fetching term type ID', { error: ttResult.error });
      return 0;
    }
    return ttResult.length > 0 ? ttResult[0].termTypeId : 0;
  }

  static async getTermIDWithTerm(termText = null) {
    if (termText == null || termText.trim() == '') {
      return 0;
    }
    let tSql = `SELECT term_id as termId FROM terms WHERE term_text = "${termText.trim()}" AND (trashed_at IS NULL OR trashed_at = 0)`;
    let tResult = await DB.execute(tSql);
    if (tResult.error) {
      logger.error('Error fetching term ID', { error: tResult.error });
      return 0;
    }
    return tResult.length > 0 ? tResult[0].termId : 0;
  }

  static async getTermTypeIDWithSlug(termTypeSlug = null) {
    if (termTypeSlug == null || termTypeSlug.trim() == '') {
      return 0;
    }
    let ttSql = `SELECT term_type_id as termTypeId FROM term_type WHERE term_type_slug = "${termTypeSlug.trim()}" AND (trashed_at IS NULL OR trashed_at = 0)`;
    let ttResult = await DB.execute(ttSql);
    if (ttResult.error) {
      logger.error('Error fetching term type ID with slug', { error: ttResult.error });
      return 0;
    }
    return ttResult.length > 0 ? ttResult[0].termTypeId : 0;
  }

  static async createTerm(termText = null, termSlug = null) {
    if (termText == null || termText.trim() == '') {
      return { status: 0, message: 'Term text is required' };
    }

    const slug = termSlug || slugify(termText);

    // Check if term already exists
    const existingTermId = await this.getTermIDWithTerm(termText);
    if (existingTermId > 0) {
      return { status: 1, termId: existingTermId, message: 'Term already exists' };
    }

    const insertSql = `INSERT INTO terms (term_text, slug, created_at) VALUES ("${termText.trim()}", "${slug}", ${Math.floor(Date.now() / 1000)})`;
    const result = await DB.execute(insertSql);

    if (result.error) {
      logger.error('Error creating term', { error: result.error });
      return { status: 0, message: 'Failed to create term' };
    }

    return { status: 1, termId: result.insertId, message: 'Term created successfully' };
  }

  static async createTermType(termId = null, termTypeSlug = null, termTypeName = null) {
    if (termId == null || termTypeSlug == null || termTypeSlug.trim() == '') {
      return { status: 0, message: 'Term ID and term type slug are required' };
    }

    const name = termTypeName || termTypeSlug.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

    // Check if term type already exists
    const existingTermTypeId = await this.getTermTypeIDWithSlug(termTypeSlug);
    if (existingTermTypeId > 0) {
      return { status: 1, termTypeId: existingTermTypeId, message: 'Term type already exists' };
    }

    const insertSql = `INSERT INTO term_type (term_id, term_type_slug, description, created_at) VALUES (${termId}, "${termTypeSlug.trim()}", "${name}", ${Math.floor(Date.now() / 1000)})`;
    const result = await DB.execute(insertSql);

    if (result.error) {
      logger.error('Error creating term type', { error: result.error });
      return { status: 0, message: 'Failed to create term type' };
    }

    return { status: 1, termTypeId: result.insertId, message: 'Term type created successfully' };
  }

  static async createTermRelationship(parentTermTypeId = null, childTermTypeId = null, relationshipType = 'parent') {
    if (parentTermTypeId == null || childTermTypeId == null) {
      return { status: 0, message: 'Parent and child term type IDs are required' };
    }

    // Check if relationship already exists
    const checkSql = `SELECT termRelationshipId FROM term_relationship WHERE parent_term_type_id = ${parentTermTypeId} AND child_term_type_id = ${childTermTypeId} AND relationshipType = "${relationshipType}" AND (trashed_at IS NULL OR trashed_at = 0)`;
    const existingResult = await DB.execute(checkSql);

    if (existingResult.error) {
      logger.error('Error checking existing relationship', { error: existingResult.error });
      return { status: 0, message: 'Failed to check existing relationship' };
    }

    if (existingResult.length > 0) {
      return { status: 1, termRelationshipId: existingResult[0].termRelationshipId, message: 'Relationship already exists' };
    }

    const insertSql = `INSERT INTO term_relationship (parent_term_type_id, child_term_type_id, relationshipType, created_at) VALUES (${parentTermTypeId}, ${childTermTypeId}, "${relationshipType}", ${Math.floor(Date.now() / 1000)})`;
    const result = await DB.execute(insertSql);

    if (result.error) {
      logger.error('Error creating term relationship', { error: result.error });
      return { status: 0, message: 'Failed to create term relationship' };
    }

    return { status: 1, termRelationshipId: result.insertId, message: 'Term relationship created successfully' };
  }

  static async getTermsByType(termTypeSlug = null, includeChildren = false) {
    if (termTypeSlug == null || termTypeSlug.trim() == '') {
      return { status: 0, message: 'Term type slug is required' };
    }

    let sql = `SELECT t.term_id as termId, t.term_text, t.slug, tt.term_type_id as termTypeId, tt.term_type_slug, tt.description
    FROM terms t
    INNER JOIN term_type tt ON t.term_id = tt.term_id
    WHERE tt.term_type_slug = "${termTypeSlug.trim()}" AND (t.trashed_at IS NULL OR t.trashed_at = 0) AND (tt.trashed_at IS NULL OR tt.trashed_at = 0)
    ORDER BY t.term_text ASC`;

    const result = await DB.execute(sql);

    if (result.error) {
      logger.error('Error fetching terms by type', { error: result.error });
      return { status: 0, message: 'Failed to fetch terms' };
    }

    if (includeChildren) {
      // Add child terms for each term
      for (let term of result) {
        const childrenSql = `SELECT t.term_id as termId, t.term_text, t.slug, tt.term_type_id as termTypeId, tt.term_type_slug, tt.description
        FROM terms t
        INNER JOIN term_type tt ON t.term_id = tt.term_id
        INNER JOIN term_relationship tr ON tt.term_type_id = tr.child_term_type_id
        WHERE tr.parent_term_type_id = ${term.termTypeId} AND tr.relationshipType = 'parent' AND (t.trashed_at IS NULL OR t.trashed_at = 0) AND (tt.trashed_at IS NULL OR tt.trashed_at = 0) AND (tr.trashed_at IS NULL OR tr.trashed_at = 0)
        ORDER BY t.term_text ASC`;

        const childrenResult = await DB.execute(childrenSql);
        term.children = childrenResult.error ? [] : childrenResult;
      }
    }

    return { status: 1, data: result, message: 'Terms fetched successfully' };
  }

  static async getTermHierarchy(termTypeSlug = null) {
    if (termTypeSlug == null || termTypeSlug.trim() == '') {
      return { status: 0, message: 'Term type slug is required' };
    }

    // Get root terms (terms without parents)
    const rootSql = `SELECT t.term_id as termId, t.term_text, t.slug, tt.term_type_id as termTypeId, tt.term_type_slug, tt.description
    FROM terms t
    INNER JOIN term_type tt ON t.term_id = tt.term_id
    LEFT JOIN term_relationship tr ON tt.term_type_id = tr.child_term_type_id AND tr.relationshipType = 'parent' AND (tr.trashed_at IS NULL OR tr.trashed_at = 0)
    WHERE tt.term_type_slug = "${termTypeSlug.trim()}" AND tr.child_term_type_id IS NULL AND (t.trashed_at IS NULL OR t.trashed_at = 0) AND (tt.trashed_at IS NULL OR tt.trashed_at = 0)
    ORDER BY t.term_text ASC`;

    const rootResult = await DB.execute(rootSql);

    if (rootResult.error) {
      logger.error('Error fetching root terms', { error: rootResult.error });
      return { status: 0, message: 'Failed to fetch term hierarchy' };
    }

    // Recursively build hierarchy
    const buildHierarchy = async (parentTermTypeId) => {
      const childrenSql = `SELECT t.termId, t.term_text, t.slug, tt.termTypeId, tt.term_type_slug, tt.description
      FROM terms t
      INNER JOIN term_type tt ON t.term_id = tt.term_id
      INNER JOIN term_relationship tr ON tt.termTypeId = tr.child_term_type_id
      WHERE tr.parent_term_type_id = ${parentTermTypeId} AND tr.relationshipType = 'parent' AND (t.trashed_at IS NULL OR t.trashed_at = 0) AND (tt.trashed_at IS NULL OR tt.trashed_at = 0) AND (tr.trashed_at IS NULL OR tr.trashed_at = 0)
      ORDER BY t.term_text ASC`;

      const childrenResult = await DB.execute(childrenSql);
      if (childrenResult.error) return [];

      for (let child of childrenResult) {
        child.children = await buildHierarchy(child.termTypeId);
      }

      return childrenResult;
    };

    for (let root of rootResult) {
      root.children = await buildHierarchy(root.termTypeId);
    }

    return { status: 1, data: rootResult, message: 'Term hierarchy fetched successfully' };
  }

  static async searchTerms(searchTerm = null, termTypeSlug = null) {
    if (searchTerm == null || searchTerm.trim() == '') {
      return { status: 0, message: 'Search term is required' };
    }

    let sql = `SELECT t.term_id as termId, t.term_text, t.slug, tt.term_type_id as termTypeId, tt.term_type_slug, tt.description
    FROM terms t
    INNER JOIN term_type tt ON t.term_id = tt.term_id
    WHERE t.term_text LIKE "%${searchTerm.trim()}%" AND (t.trashed_at IS NULL OR t.trashed_at = 0) AND (tt.trashed_at IS NULL OR tt.trashed_at = 0)`;

    if (termTypeSlug) {
      sql += ` AND tt.term_type_slug = "${termTypeSlug.trim()}"`;
    }

    sql += ` ORDER BY t.term_text ASC`;

    const result = await DB.execute(sql);

    if (result.error) {
      logger.error('Error searching terms', { error: result.error });
      return { status: 0, message: 'Failed to search terms' };
    }

    return { status: 1, data: result, message: 'Terms search completed successfully' };
  }

  static async updateTerm(termId = null, termText = null, termSlug = null) {
    if (termId == null || termText == null || termText.trim() == '') {
      return { status: 0, message: 'Term ID and term text are required' };
    }

    const slug = termSlug || slugify(termText);

    const updateSql = `UPDATE terms SET term_text = "${termText.trim()}", slug = "${slug}", updated_at = ${Math.floor(Date.now() / 1000)} WHERE term_id = ${termId}`;
    const result = await DB.execute(updateSql);

    if (result.error) {
      logger.error('Error updating term', { error: result.error });
      return { status: 0, message: 'Failed to update term' };
    }

    return { status: 1, message: 'Term updated successfully' };
  }

  static async updateTermType(termTypeId = null, termTypeName = null, termTypeSlug = null) {
    if (termTypeId == null) {
      return { status: 0, message: 'Term type ID is required' };
    }

    let updateFields = [];
    if (termTypeName) {
      updateFields.push(`description = "${termTypeName.trim()}"`);
    }
    if (termTypeSlug) {
      updateFields.push(`term_type_slug = "${termTypeSlug.trim()}"`);
    }

    if (updateFields.length === 0) {
      return { status: 0, message: 'No fields to update' };
    }

    updateFields.push(`updated_at = ${Math.floor(Date.now() / 1000)}`);

    const updateSql = `UPDATE term_type SET ${updateFields.join(', ')} WHERE term_type_id = ${termTypeId}`;
    const result = await DB.execute(updateSql);

    if (result.error) {
      logger.error('Error updating term type', { error: result.error });
      return { status: 0, message: 'Failed to update term type' };
    }

    return { status: 1, message: 'Term type updated successfully' };
  }

  static async deleteTerm(termId = null, softDelete = true) {
    if (termId == null) {
      return { status: 0, message: 'Term ID is required' };
    }

    let deleteSql;
    if (softDelete) {
      deleteSql = `UPDATE terms SET trashed_at = ${Math.floor(Date.now() / 1000)} WHERE term_id = ${termId}`;
    } else {
      deleteSql = `DELETE FROM terms WHERE term_id = ${termId}`;
    }

    const result = await DB.execute(deleteSql);

    if (result.error) {
      logger.error('Error deleting term', { error: result.error });
      return { status: 0, message: 'Failed to delete term' };
    }

    return { status: 1, message: 'Term deleted successfully' };
  }

  static async deleteTermType(termTypeId = null, softDelete = true) {
    if (termTypeId == null) {
      return { status: 0, message: 'Term type ID is required' };
    }

    let deleteSql;
    if (softDelete) {
      deleteSql = `UPDATE term_type SET trashed_at = ${Math.floor(Date.now() / 1000)} WHERE term_type_id = ${termTypeId}`;
    } else {
      deleteSql = `DELETE FROM term_type WHERE term_type_id = ${termTypeId}`;
    }

    const result = await DB.execute(deleteSql);

    if (result.error) {
      logger.error('Error deleting term type', { error: result.error });
      return { status: 0, message: 'Failed to delete term type' };
    }

    return { status: 1, message: 'Term type deleted successfully' };
  }

  static async deleteTermRelationship(termRelationshipId = null, softDelete = true) {
    if (termRelationshipId == null) {
      return { status: 0, message: 'Term relationship ID is required' };
    }

    let deleteSql;
    if (softDelete) {
      deleteSql = `UPDATE term_relationship SET trashed_at = ${Math.floor(Date.now() / 1000)} WHERE termRelationshipId = ${termRelationshipId}`;
    } else {
      deleteSql = `DELETE FROM term_relationship WHERE termRelationshipId = ${termRelationshipId}`;
    }

    const result = await DB.execute(deleteSql);

    if (result.error) {
      logger.error('Error deleting term relationship', { error: result.error });
      return { status: 0, message: 'Failed to delete term relationship' };
    }

    return { status: 1, message: 'Term relationship deleted successfully' };
  }

  static async getTermTypes() {
    const sql = `SELECT DISTINCT tt.term_type_slug, tt.description, COUNT(t.termId) as termCount
    FROM term_type tt
    LEFT JOIN terms t ON tt.term_id = t.term_id AND (t.trashed_at IS NULL OR t.trashed_at = 0)
    WHERE (tt.trashed_at IS NULL OR tt.trashed_at = 0)
    GROUP BY tt.term_type_slug, tt.description
    ORDER BY tt.description ASC`;

    const result = await DB.execute(sql);

    if (result.error) {
      logger.error('Error fetching term types', { error: result.error });
      return { status: 0, message: 'Failed to fetch term types' };
    }

    return { status: 1, data: result, message: 'Term types fetched successfully' };
  }

  static async getTermStats() {
    const sql = `SELECT 
      COUNT(DISTINCT t.term_id) as totalTerms,
      COUNT(DISTINCT tt.term_type_id) as totalTermTypes,
      COUNT(DISTINCT tr.termRelationshipId) as totalRelationships
    FROM terms t
    LEFT JOIN term_type tt ON t.term_id = tt.term_id AND (tt.trashed_at IS NULL OR tt.trashed_at = 0)
    LEFT JOIN term_relationship tr ON tt.term_type_id = tr.parent_term_type_id AND (tr.trashed_at IS NULL OR tr.trashed_at = 0)
    WHERE (t.trashed_at IS NULL OR t.trashed_at = 0)`;

    const result = await DB.execute(sql);

    if (result.error) {
      logger.error('Error fetching term stats', { error: result.error });
      return { status: 0, message: 'Failed to fetch term stats' };
    }

    return { status: 1, data: result[0], message: 'Term stats fetched successfully' };
  }

  static async bulkCreateTerms(termsData = []) {
    if (!Array.isArray(termsData) || termsData.length === 0) {
      return { status: 0, message: 'Terms data array is required' };
    }

    const results = [];
    const errors = [];

    for (let termData of termsData) {
      try {
        const { termText, termTypeSlug, termTypeName } = termData;

        // Create or get term
        const termResult = await this.createTerm(termText);
        if (termResult.status === 0) {
          errors.push({ termText, error: termResult.message });
          continue;
        }

        // Create or get term type
        const termTypeResult = await this.createTermType(termResult.termId, termTypeSlug, termTypeName);
        if (termTypeResult.status === 0) {
          errors.push({ termText, error: termTypeResult.message });
          continue;
        }

        results.push({
          termText,
          termId: termResult.termId,
          termTypeId: termTypeResult.termTypeId,
          status: 'success',
        });
      } catch (error) {
        errors.push({ termText: termData.termText, error: error.message });
      }
    }

    return {
      status: 1,
      data: {
        successful: results,
        failed: errors,
        totalProcessed: termsData.length,
        successCount: results.length,
        errorCount: errors.length,
      },
      message: `Bulk operation completed. ${results.length} successful, ${errors.length} failed.`,
    };
  }

  static async validateTermData(termData) {
    const errors = [];

    if (!termData.termText || termData.termText.trim() === '') {
      errors.push('Term text is required');
    }

    if (!termData.termTypeSlug || termData.termTypeSlug.trim() === '') {
      errors.push('Term type slug is required');
    }

    if (termData.termText && termData.termText.length > 255) {
      errors.push('Term text must be less than 255 characters');
    }

    if (termData.termTypeSlug && !/^[a-z0-9-]+$/.test(termData.termTypeSlug)) {
      errors.push('Term type slug must contain only lowercase letters, numbers, and hyphens');
    }

    return {
      isValid: errors.length === 0,
      errors: errors,
    };
  }
}

module.exports = TermsHelper;
