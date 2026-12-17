'use strict';
/**
 * SMS hook. In OTP_MODE=demo nothing is sent (the OTP is shown on screen so you can try the app).
 * For production set OTP_MODE=sms and implement this function with an Indian SMS gateway
 * (MSG91, Twilio, Kaleyra, ...). DLT template registration is mandatory for transactional SMS in India.
 */
async function sendSms(mobile, message) {
  throw new Error('SMS gateway not configured: implement sendSms() in server/sms.js');
}
module.exports = { sendSms };
