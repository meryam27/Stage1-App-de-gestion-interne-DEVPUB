const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD // Doit être un mot de passe d'application
  },
  // Ajoutez ces options pour plus de débogage
  logger: true,
  debug: true
});
 

async function sendDailyReport(to, subject, htmlContent, pdfBuffer) {
    console.log("EMAIL_USER:", process.env.EMAIL_USER);
console.log("EMAIL_PASSWORD:", process.env.EMAIL_PASSWORD ? "✅ défini" : "❌ vide");
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER || 'noreply@devpub.com',
      to: to,
      subject: subject,
      html: htmlContent,
      attachments: [{
        filename: `rapport-quotidien-${new Date().toISOString().split('T')[0]}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf'
      }]
    };

    const result = await transporter.sendMail(mailOptions);
    console.log(`Email envoyé à ${to}: ${result.messageId}`);
    return result;
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email:', error);
    throw error;
  }
}

module.exports = { sendDailyReport };