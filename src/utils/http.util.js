const http = require('node:http');

const { logger } = require('@/logger');

const request = async (option, next) => {
  try {
    if (option.url && option.url != '') {
      let url = new URL(option.url);
      protocol = url.protocol; // https:
      host = url.host; // with port
      option.hostname = url.hostname; // without port
      option.port = url.port && url.port != '' ? url.port : null; // without port
      option.path = url.pathname; // /url
      q = url.search; // /query ?jhgj=jkdfhdjs&hjg=kjkj
      if (q && q != '') {
        option.path += q;
      }
    }
    const req = http.request(option, function (res) {
      const chunks = [];
      res.on('data', function (chunk) {
        chunks.push(chunk);
      });

      res.on('end', function () {
        const body = Buffer.concat(chunks);
        next(body.toString());
      });
    });

    let data = option.data && typeof option.data != 'undefined' ? option.data : '';
    req.write(JSON.stringify(data));
    req.end();
  } catch (error) {
    // Handle the error here
    logger.error('Error in http util:', { error });
    next(error);
  }
};

module.exports = {
  request,
};
