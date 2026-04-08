const fs = require('node:fs');
const path = require('node:path');

const nodemailer = require('nodemailer');

const ENV = require('@/config/env');

const { MessageCode, validateByInterfaceName } = require('@/types');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('MailService');

const smtpConfig = {
  host: ENV.MAIL.HOST,
  port: ENV.MAIL.PORT,
  secure: ENV.MAIL.SECURE,
  auth: {
    user: ENV.MAIL.AUTH.USER,
    pass: ENV.MAIL.AUTH.PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
};
const transporter = nodemailer.createTransport(smtpConfig);

const getMailObject = async (to, subject, html, cc, bcc, attachments) => {
  function MailException(message) {
    this.message = message;
    this.name = 'MailException';
  }
  const mailObject = {};
  mailObject.from = ENV.MAIL.AUTH.USER;
  if (to) mailObject.to = to;
  else throw new MailException('To field is mandatory');
  if (subject) mailObject.subject = subject;
  else throw new MailException('Subject is mandatory');
  if (html) mailObject.html = html;
  else throw new MailException('Body is mandatory');
  if (cc && cc != '') mailObject.cc = cc;
  if (bcc && bcc != '') mailObject.bcc = bcc;

  if (attachments) mailObject.attachments = attachments;

  return mailObject;
};

const emailTransporter = async (contents, cb) => {
  return transporter.sendMail(contents, function (error, info) {
    if (error) {
      logger.error('Error in emailTransporter method', { error: error.message, stack: error.stack });
      cb({ mailSuccess: false, data: null });
    } else cb({ mailSuccess: true, data: info });
  });
};

const sendMail = async (data) => {
  // Validate mail request using interface
  if (!validateByInterfaceName('IMailRequest', data).isValid) {
    logger.error('Invalid mail request data', { data: { ...data, html: '[REDACTED]' } });
    return { error: MessageCode.VALIDATION_ERROR, message: 'Invalid mail request data' };
  }

  logger.debug('Sending mail', {
    to: data.email,
    subject: data.subject,
    isTemplate: data.isTplRequired,
  });

  let result = { status: 0, message: 'Mail not sent', messageCode: MessageCode.MAIL_NOT_SENT };
  if (!data.email || data.email == '') {
    result.message = 'Email not found';
    result.messageCode = MessageCode.EMAIL_NOT_FOUND;
    return result;
  }
  if (!data.subject || data.subject == '') {
    result.message = 'Subject not found';
    result.messageCode = MessageCode.SUBJECT_NOT_FOUND;
    return result;
  }
  if ((!'isTplRequired') in data) {
    result.message = 'isTplRequired not found';
    result.messageCode = MessageCode.IS_TPL_REQUIRED_NOT_FOUND;
    return result;
  }
  let subject = data.subject;
  if (!data.isTplRequired) {
    if (!data.html || data.html == '') {
      result.message = 'HTML not found';
      result.messageCode = MessageCode.HTML_NOT_FOUND;
      return result;
    }
    let mailObject = await getMailObject(data.email, subject, data.html, null, null, data.attachments);
    await emailTransporter(mailObject, function (res) {
      if ('mailSuccess' in res) {
        if (res.mailSuccess) {
          result.status = 1;
          result.message = 'Mail sent';
          result.messageCode = MessageCode.MAIL_SENT;
          return result;
        } else {
          result.message = 'Mail not sent';
          result.messageCode = MessageCode.MAIL_NOT_SENT;
          return result;
        }
      } else {
        result.message = 'Mail not sent';
        result.messageCode = MessageCode.MAIL_NOT_SENT;
        return result;
      }
    });

    result.status = 1;
    result.message = 'Mail sent';
    result.messageCode = MessageCode.MAIL_SENT;
    return result;
  } else {
    if (!data.templatePath || data.templatePath == '') {
      result.message = 'Template path not found';
      result.messageCode = MessageCode.TEMPLATE_PATH_NOT_FOUND;
      return result;
    }
    // if(!data.templateData || data.templateData == "") {
    //     rs.message = "Template data not found";
    //     rs.messageCode = "TEMPLATE_DATA_NOT_FOUND";
    //     return rs;
    // }
    let filePath = path.join('./src/templates/emailers/' + data.templatePath + '.html');
    fs.readFile(filePath, async function read(err, bufcontent) {
      let content = bufcontent.toString();
      if (data.templateData && data.templateData.length > 0) {
        data.templateData.forEach(function (item) {
          content = content.replace(`###${item.key}###`, item.value);
        });
      }

      let mailObject = await getMailObject(data.email, subject, content, null, null);
      await emailTransporter(mailObject, function (res) {
        if ('mailSuccess' in res) {
          if (res.mailSuccess) {
            result.status = 1;
            result.message = 'Mail sent';
            result.messageCode = MessageCode.MAIL_SENT;
            return result;
          } else {
            result.message = 'Mail not sent';
            result.messageCode = MessageCode.MAIL_NOT_SENT;
            return result;
          }
        } else {
          result.message = 'Mail not sent';
          result.messageCode = MessageCode.MAIL_NOT_SENT;
          return result;
        }
      });
    });

    result.status = 1;
    result.message = 'Mail sent';
    result.messageCode = MessageCode.MAIL_SENT;
    return result;
  }
};

module.exports = {
  sendMail,
};
