require("dotenv").config();
const { sendDailyReport } = require("./utils/emailService");

(async () => {
  try {
    await sendDailyReport(
      "aichasaaydi72@gmail.com",
      "Test Email",
      "<h1>Hello Devpub 🚀</h1>",
      Buffer.from("Ceci est un PDF factice", "utf-8")
    );
  } catch (e) {
    console.error(e);
  }
})();
