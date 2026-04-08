class FilterBuilder {
  constructor(query, options = {}) {
    this.query = query;
    this.filters = {};
    this.options = {
      parseNumbers: true,
      parseBooleans: true,
      sanitizeStrings: true,
      defaultValues: {},
      allowedKeys: null,
      keyMapping: {},
      ...options,
    };
  }

  applyDefaults() {
    for (const [key, value] of Object.entries(this.options.defaultValues)) {
      if (this.query[key] === undefined) {
        this.filters[key] = value;
      }
    }
    return this;
  }

  sanitize() {
    for (const [key, value] of Object.entries(this.query)) {
      if (this.options.allowedKeys && !this.options.allowedKeys.includes(key)) {
        continue;
      }

      const mappedKey = this.options.keyMapping[key] || key;
      let processedValue = value;

      if (this.options.sanitizeStrings && typeof processedValue === 'string') {
        processedValue = processedValue.trim();
      }

      if (this.options.parseNumbers && !isNaN(processedValue) && processedValue !== '') {
        processedValue = Number(processedValue);
      }

      if (this.options.parseBooleans && typeof processedValue === 'string') {
        if (processedValue.toLowerCase() === 'true') {
          processedValue = true;
        } else if (processedValue.toLowerCase() === 'false') {
          processedValue = false;
        }
      }

      this.filters[mappedKey] = processedValue;
    }
    return this;
  }

  build() {
    this.applyDefaults();
    this.sanitize();
    return this.filters;
  }

  // Specific filter methods
  addFilter(key, value, operator = '=') {
    this.filters[key] = { value, operator };
    return this;
  }

  addRangeFilter(key, min, max) {
    this.filters[key] = { min, max, type: 'range' };
    return this;
  }

  addInFilter(key, values) {
    this.filters[key] = { values, type: 'in' };
    return this;
  }

  addLikeFilter(key, value) {
    this.filters[key] = { value, type: 'like' };
    return this;
  }

  addDateRangeFilter(key, startDate, endDate) {
    this.filters[key] = { startDate, endDate, type: 'dateRange' };
    return this;
  }

  // Validation methods
  validateRequired(requiredFields) {
    const missing = [];
    for (const field of requiredFields) {
      if (this.filters[field] === undefined || this.filters[field] === null || this.filters[field] === '') {
        missing.push(field);
      }
    }
    return missing.length === 0 ? null : missing;
  }

  validateTypes(typeMap) {
    const errors = [];
    for (const [field, expectedType] of Object.entries(typeMap)) {
      if (this.filters[field] !== undefined) {
        const actualType = typeof this.filters[field];
        if (actualType !== expectedType) {
          errors.push(`${field} should be ${expectedType}, got ${actualType}`);
        }
      }
    }
    return errors.length === 0 ? null : errors;
  }

  validateRange(field, min, max) {
    if (this.filters[field] !== undefined) {
      const value = this.filters[field];
      if (typeof value === 'number' && (value < min || value > max)) {
        return `${field} must be between ${min} and ${max}`;
      }
    }
    return null;
  }

  validateLength(field, minLength, maxLength) {
    if (this.filters[field] !== undefined) {
      const value = String(this.filters[field]);
      if (value.length < minLength || value.length > maxLength) {
        return `${field} length must be between ${minLength} and ${maxLength}`;
      }
    }
    return null;
  }

  validatePattern(field, pattern) {
    if (this.filters[field] !== undefined) {
      const value = String(this.filters[field]);
      if (!pattern.test(value)) {
        return `${field} format is invalid`;
      }
    }
    return null;
  }

  // Utility methods
  hasFilter(key) {
    return this.filters[key] !== undefined;
  }

  getFilter(key) {
    return this.filters[key];
  }

  removeFilter(key) {
    delete this.filters[key];
    return this;
  }

  clearFilters() {
    this.filters = {};
    return this;
  }

  getFilterCount() {
    return Object.keys(this.filters).length;
  }

  // Advanced filtering
  addNestedFilter(key, nestedFilters) {
    this.filters[key] = { ...nestedFilters, type: 'nested' };
    return this;
  }

  addCustomFilter(key, customLogic) {
    this.filters[key] = { customLogic, type: 'custom' };
    return this;
  }

  // Export methods
  toObject() {
    return { ...this.filters };
  }

  toArray() {
    return Object.entries(this.filters).map(([key, value]) => ({ key, value }));
  }

  toQueryString() {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(this.filters)) {
      if (typeof value === 'object' && value !== null) {
        params.append(key, JSON.stringify(value));
      } else {
        params.append(key, String(value));
      }
    }
    return params.toString();
  }

  // Clone method
  clone() {
    const cloned = new FilterBuilder(this.query, this.options);
    cloned.filters = { ...this.filters };
    return cloned;
  }

  // Merge with another FilterBuilder
  merge(otherFilterBuilder) {
    this.filters = { ...this.filters, ...otherFilterBuilder.filters };
    return this;
  }

  // Conditional filtering
  addConditionalFilter(condition, key, value) {
    if (condition) {
      this.filters[key] = value;
    }
    return this;
  }

  // Transform filters
  transform(transformer) {
    this.filters = transformer(this.filters);
    return this;
  }

  // Filter by existence
  addExistsFilter(key, exists = true) {
    this.filters[key] = { exists, type: 'exists' };
    return this;
  }

  // Sort and pagination helpers
  addSort(sortBy, sortOrder = 'asc') {
    this.filters._sort = { field: sortBy, order: sortOrder };
    return this;
  }

  addPagination(page = 1, limit = 10) {
    this.filters._pagination = { page, limit };
    return this;
  }

  // Search functionality
  addSearch(searchTerm, searchFields = []) {
    this.filters._search = { term: searchTerm, fields: searchFields };
    return this;
  }

  // Date filtering helpers
  addTodayFilter(key) {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    this.filters[key] = {
      startDate: startOfDay.toISOString(),
      endDate: endOfDay.toISOString(),
      type: 'dateRange',
    };
    return this;
  }

  addThisWeekFilter(key) {
    const today = new Date();
    const startOfWeek = new Date(today.setDate(today.getDate() - today.getDay()));
    const endOfWeek = new Date(today.setDate(today.getDate() - today.getDay() + 6));

    this.filters[key] = {
      startDate: startOfWeek.toISOString(),
      endDate: endOfWeek.toISOString(),
      type: 'dateRange',
    };
    return this;
  }

  addThisMonthFilter(key) {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    this.filters[key] = {
      startDate: startOfMonth.toISOString(),
      endDate: endOfMonth.toISOString(),
      type: 'dateRange',
    };
    return this;
  }

  // Status filtering
  addStatusFilter(status) {
    this.filters.status = status;
    return this;
  }

  addActiveFilter() {
    this.filters.status = 'active';
    return this;
  }

  addInactiveFilter() {
    this.filters.status = 'inactive';
    return this;
  }

  // Category filtering
  addCategoryFilter(category) {
    this.filters.category = category;
    return this;
  }

  addTagFilter(tags) {
    this.filters.tags = Array.isArray(tags) ? tags : [tags];
    return this;
  }

  // Price filtering
  addPriceRangeFilter(minPrice, maxPrice) {
    this.filters.price = { min: minPrice, max: maxPrice, type: 'range' };
    return this;
  }

  // Location filtering
  addLocationFilter(latitude, longitude, radius) {
    this.filters.location = { lat: latitude, lng: longitude, radius, type: 'geo' };
    return this;
  }

  // Advanced query building
  buildSQLWhereClause() {
    const conditions = [];
    const values = [];

    for (const [key, filter] of Object.entries(this.filters)) {
      if (key.startsWith('_')) continue; // Skip special filters

      if (typeof filter === 'object' && filter !== null) {
        switch (filter.type) {
          case 'range':
            conditions.push(`${key} BETWEEN ? AND ?`);
            values.push(filter.min, filter.max);
            break;
          case 'in':
            const placeholders = filter.values.map(() => '?').join(', ');
            conditions.push(`${key} IN (${placeholders})`);
            values.push(...filter.values);
            break;
          case 'like':
            conditions.push(`${key} LIKE ?`);
            values.push(`%${filter.value}%`);
            break;
          case 'dateRange':
            conditions.push(`${key} BETWEEN ? AND ?`);
            values.push(filter.startDate, filter.endDate);
            break;
          case 'exists':
            conditions.push(`${key} IS ${filter.exists ? 'NOT NULL' : 'NULL'}`);
            break;
          case 'geo':
            // This would need a more complex implementation for geographic queries
            conditions.push(`ST_Distance_Sphere(POINT(${filter.lng}, ${filter.lat}), POINT(longitude, latitude)) <= ?`);
            values.push(filter.radius);
            break;
          default:
            if (filter.operator) {
              conditions.push(`${key} ${filter.operator} ?`);
              values.push(filter.value);
            } else {
              conditions.push(`${key} = ?`);
              values.push(filter);
            }
        }
      } else {
        conditions.push(`${key} = ?`);
        values.push(filter);
      }
    }

    return {
      whereClause: conditions.length > 0 ? conditions.join(' AND ') : '1',
      values,
    };
  }

  // JSON export/import
  toJSON() {
    return JSON.stringify({
      filters: this.filters,
      options: this.options,
    });
  }

  static fromJSON(jsonString) {
    const data = JSON.parse(jsonString);
    const builder = new FilterBuilder({}, data.options);
    builder.filters = data.filters;
    return builder;
  }
}

module.exports = FilterBuilder;
