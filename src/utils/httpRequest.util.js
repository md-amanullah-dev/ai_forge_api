const axios = require('axios');

class HttpRequest {
  constructor(baseURL = '', timeout = 30000) {
    this.client = axios.create({
      baseURL,
      timeout,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Node-API-Base/1.0',
      },
    });

    this.setupInterceptors();
  }

  setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Add timestamp to requests
        config.metadata = { startTime: new Date() };
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => {
        // Calculate request duration
        const duration = new Date() - response.config.metadata.startTime;
        response.metadata = { duration };
        return response;
      },
      (error) => {
        if (error.config && error.config.metadata) {
          const duration = new Date() - error.config.metadata.startTime;
          error.metadata = { duration };
        }
        return Promise.reject(error);
      }
    );
  }

  // Set default headers
  setHeaders(headers) {
    this.client.defaults.headers.common = {
      ...this.client.defaults.headers.common,
      ...headers,
    };
    return this;
  }

  // Set authorization header
  setAuth(token, type = 'Bearer') {
    this.client.defaults.headers.common['Authorization'] = `${type} ${token}`;
    return this;
  }

  // Set base URL
  setBaseURL(baseURL) {
    this.client.defaults.baseURL = baseURL;
    return this;
  }

  // Set timeout
  setTimeout(timeout) {
    this.client.defaults.timeout = timeout;
    return this;
  }

  // GET request
  async get(url, config = {}) {
    try {
      const response = await this.client.get(url, config);
      return this.formatResponse(response);
    } catch (error) {
      return this.formatError(error);
    }
  }

  // POST request
  async post(url, data = {}, config = {}) {
    try {
      const response = await this.client.post(url, data, config);
      return this.formatResponse(response);
    } catch (error) {
      return this.formatError(error);
    }
  }

  // PUT request
  async put(url, data = {}, config = {}) {
    try {
      const response = await this.client.put(url, data, config);
      return this.formatResponse(response);
    } catch (error) {
      return this.formatError(error);
    }
  }

  // PATCH request
  async patch(url, data = {}, config = {}) {
    try {
      const response = await this.client.patch(url, data, config);
      return this.formatResponse(response);
    } catch (error) {
      return this.formatError(error);
    }
  }

  // DELETE request
  async delete(url, config = {}) {
    try {
      const response = await this.client.delete(url, config);
      return this.formatResponse(response);
    } catch (error) {
      return this.formatError(error);
    }
  }

  // HEAD request
  async head(url, config = {}) {
    try {
      const response = await this.client.head(url, config);
      return this.formatResponse(response);
    } catch (error) {
      return this.formatError(error);
    }
  }

  // OPTIONS request
  async options(url, config = {}) {
    try {
      const response = await this.client.options(url, config);
      return this.formatResponse(response);
    } catch (error) {
      return this.formatError(error);
    }
  }

  // Upload file
  async upload(url, file, additionalData = {}, config = {}) {
    try {
      const formData = new FormData();
      formData.append('file', file);

      // Add additional data
      for (const [key, value] of Object.entries(additionalData)) {
        formData.append(key, value);
      }

      const response = await this.client.post(url, formData, {
        ...config,
        headers: {
          ...config.headers,
          'Content-Type': 'multipart/form-data',
        },
      });

      return this.formatResponse(response);
    } catch (error) {
      return this.formatError(error);
    }
  }

  // Download file
  async download(url, config = {}) {
    try {
      const response = await this.client.get(url, {
        ...config,
        responseType: 'stream',
      });

      return {
        success: true,
        data: response.data,
        headers: response.headers,
        status: response.status,
        metadata: response.metadata,
      };
    } catch (error) {
      return this.formatError(error);
    }
  }

  // Batch requests
  async batch(requests) {
    try {
      const promises = requests.map((request) => {
        const { method, url, data, config } = request;
        return this.client.request({
          method: method.toLowerCase(),
          url,
          data,
          ...config,
        });
      });

      const responses = await Promise.allSettled(promises);

      return responses.map((result, index) => {
        if (result.status === 'fulfilled') {
          return {
            success: true,
            index,
            ...this.formatResponse(result.value),
          };
        } else {
          return {
            success: false,
            index,
            ...this.formatError(result.reason),
          };
        }
      });
    } catch (error) {
      return this.formatError(error);
    }
  }

  // Retry request with exponential backoff
  async retry(url, config = {}, maxRetries = 3, baseDelay = 1000) {
    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.client.request({
          url,
          ...config,
        });
        return this.formatResponse(response);
      } catch (error) {
        lastError = error;

        if (attempt === maxRetries) {
          break;
        }

        // Calculate delay with exponential backoff
        const delay = baseDelay * Math.pow(2, attempt);
        await this.sleep(delay);
      }
    }

    return this.formatError(lastError);
  }

  // Sleep utility
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Format successful response
  formatResponse(response) {
    return {
      success: true,
      data: response.data,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      metadata: response.metadata,
    };
  }

  // Format error response
  formatError(error) {
    if (error.response) {
      // Server responded with error status
      return {
        success: false,
        error: {
          message: error.message,
          status: error.response.status,
          statusText: error.response.statusText,
          data: error.response.data,
          headers: error.response.headers,
        },
        metadata: error.metadata,
      };
    } else if (error.request) {
      // Request was made but no response received
      return {
        success: false,
        error: {
          message: 'No response received',
          code: 'NO_RESPONSE',
          request: error.request,
        },
        metadata: error.metadata,
      };
    } else {
      // Something else happened
      return {
        success: false,
        error: {
          message: error.message,
          code: 'REQUEST_ERROR',
        },
        metadata: error.metadata,
      };
    }
  }

  // Create instance with custom config
  static create(config = {}) {
    return new HttpRequest(config.baseURL, config.timeout);
  }

  // Utility methods
  static isSuccessResponse(response) {
    return response.success === true;
  }

  static isErrorResponse(response) {
    return response.success === false;
  }

  static getErrorStatus(response) {
    return response.error?.status || null;
  }

  static getErrorMessage(response) {
    return response.error?.message || 'Unknown error';
  }

  static getResponseData(response) {
    return response.data || null;
  }

  // Request builder pattern
  static builder() {
    return new RequestBuilder();
  }
}

class RequestBuilder {
  constructor() {
    this.config = {};
  }

  baseURL(url) {
    this.config.baseURL = url;
    return this;
  }

  timeout(ms) {
    this.config.timeout = ms;
    return this;
  }

  headers(headers) {
    this.config.headers = headers;
    return this;
  }

  auth(token, type = 'Bearer') {
    this.config.auth = { token, type };
    return this;
  }

  build() {
    const client = new HttpRequest(this.config.baseURL, this.config.timeout);

    if (this.config.headers) {
      client.setHeaders(this.config.headers);
    }

    if (this.config.auth) {
      client.setAuth(this.config.auth.token, this.config.auth.type);
    }

    return client;
  }
}

module.exports = HttpRequest;
