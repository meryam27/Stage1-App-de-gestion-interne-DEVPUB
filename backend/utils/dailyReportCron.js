const cron = require('node-cron');
const { gatherDailyReportData } = require('./dataCollector');
const { generateDailyReport } = require('./pdfGenerator');
const { sendDailyReport } = require('./emailService');
const User = require('../models/user');

async function generateAndSendDailyReport() {
  try {
    console.log('🚀 Début de la génération du rapport quotidien...');
    
    // 1. Collecter les données
    const reportData = await gatherDailyReportData();
    
    // 2. Générer le PDF
    const pdfBuffer = await generateDailyReport(reportData);
    
    // 3. Récupérer les administrateurs
    const admins = await User.find({ role: 'admin' }).select('name email');
    
    const logoUrl="http://localhost:5001/public/uploads/logo.png";
    // 4. Préparer le contenu HTML de l'email
    const htmlContent=` <!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Rapport Quotidien DEVPUB</title>
  <style>
    body { 
      font-family: Arial, sans-serif; 
      line-height: 1.6; 
      color: #333; 
      margin: 0;
      padding: 0;
      background-color: #f9fafb;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    .header {
      background: linear-gradient(135deg, #4CAF50 0%, #2E7D32 100%);
      padding: 30px 20px;
      text-align: center;
      color: white;
    }
    .logo {
      font-size: 28px;
      font-weight: bold;
      margin-bottom: 10px;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .logo-icon {
      margin-right: 10px;
      font-size: 32px;
    }
    .header h1 {
      margin: 10px 0 5px 0;
      font-size: 24px;
    }
    .header p {
      margin: 0;
      opacity: 0.9;
    }
    .content {
      padding: 25px;
    }
    .summary {
      margin: 20px 0;
      padding: 20px;
      background-color: #f9f9f9;
      border-left: 4px solid #4CAF50;
      border-radius: 4px;
    }
    .summary h2 {
      margin-top: 0;
      color: #2E7D32;
      display: flex;
      align-items: center;
    }
    .summary h2::before {
      content: "📊";
      margin-right: 10px;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 15px;
      margin-top: 15px;
    }
    .stat-card {
      background: white;
      padding: 15px;
      border-radius: 6px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.05);
      text-align: center;
    }
    .stat-value {
      font-size: 24px;
      font-weight: bold;
      color: #4CAF50;
      margin-bottom: 5px;
    }
    .stat-label {
      font-size: 14px;
      color: #666;
    }
    ul {
      padding-left: 20px;
    }
    li {
      margin-bottom: 8px;
    }
    .footer {
      margin-top: 30px;
      padding: 20px;
      text-align: center;
      font-size: 12px;
      color: #666;
      background-color: #f5f5f5;
      border-top: 1px solid #eee;
    }
    .highlight {
      background-color: #fff8e1;
      padding: 15px;
      border-radius: 6px;
      margin: 20px 0;
      border-left: 4px solid #ffc107;
    }
    .button {
      display: inline-block;
      padding: 12px 24px;
      background-color: #4CAF50;
      color: white;
      text-decoration: none;
      border-radius: 4px;
      font-weight: bold;
      margin-top: 15px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">
        <span class="logo-icon">🚀</span>
        <span>DEVPUB</span>
      </div>
      <h1>Rapport Quotidien</h1>
      <p>Date: ${reportData.date}</p>
    </div>
    
    <div class="content">
      <div class="summary">
        <h2>Résumé de la journée</h2>
        
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">${reportData.summary.employees}</div>
            <div class="stat-label">Employés</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${reportData.summary.managers}</div>
            <div class="stat-label">Managers</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${reportData.summary.admins}</div>
            <div class="stat-label">Administrateurs</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${reportData.summary.employeesValidated}/${reportData.summary.employees}</div>
            <div class="stat-label">Validations</div>
          </div>
        </div>
        
        <ul>
          <li><strong>Tâches quotidiennes:</strong> ${reportData.summary.totalTasksCompleted}/${reportData.summary.totalTasks} complétées</li>
          <li><strong>Tâches en retard:</strong> ${reportData.summary.lateTasks}</li>
          <li><strong>Projets:</strong> ${reportData.summary.projectsCount} projets actifs</li>
        </ul>
      </div>
      
      <div class="highlight">
        <h3>📋 Rapport détaillé en pièce jointe</h3>
        <p>Le PDF joint contient une analyse complète de l'activité quotidienne :</p>
        <ul>
          <li>Détails des tâches quotidiennes complétées et en attente</li>
          <li>Progression des tâches longues</li>
          <li>Performance individuelle des employés</li>
          <li>État d'avancement des projets</li>
          <li>Activités des administrateurs et managers</li>
        </ul>
      </div>
      
      <p style="text-align: center;">
        <a href="#" class="button">Accéder au tableau de bord</a>
      </p>
    </div>
    
    <div class="footer">
      <p>Ce rapport a été généré automatiquement par le système DEVPUB</p>
      <p>© ${new Date().getFullYear()} DEVPUB. Tous droits réservés.</p>
    </div>
  </div>
</body>
</html>`
    
    // 5. Envoyer à chaque administrateur
    for (const admin of admins) {
      await sendDailyReport(
        admin.email,
        `Rapport Quotidien DEVPUB - ${reportData.date}`,
        htmlContent,
        pdfBuffer
      );
    }
    
    console.log('✅ Rapport quotidien envoyé avec succès aux administrateurs');
    return { success: true, sentTo: admins.length };
  } catch (error) {
    console.error('❌ Erreur lors de la génération du rapport:', error);
    
    // Envoyer une notification d'erreur aux admins
    const admins = await User.find({ role: 'admin' }).select('email');
    for (const admin of admins) {
      try {
        await sendDailyReport(
          admin.email,
          'ERREUR - Génération du rapport quotidien',
          `<p>La génération automatique du rapport quotidien a échoué.</p>
           <p>Erreur: ${error.message}</p>
           <p>Veuillez vérifier les logs pour plus de détails.</p>`,
          null
        );
      } catch (emailError) {
        console.error('Échec de l\'envoi de l\'email d\'erreur:', emailError);
      }
    }
    
    throw error;
  }
}

// Démarrer la tâche planifiée (tous les jours à 23h00)
function startDailyReportCron() {
  // Planification: tous les jours à 23h00
  cron.schedule('0 23 * * *', async () => {
    console.log('⏰ Déclenchement planifié du rapport quotidien');
    await generateAndSendDailyReport();
  });
  
  console.log('✅ Tâche planifiée de rapport quotidien configurée (23h00 tous les jours)');
}

// Optionnel: Fonction pour déclencher manuellement le rapport
async function triggerManualReport() {
  console.log('🔧 Déclenchement manuel du rapport');
  return await generateAndSendDailyReport();
}

module.exports = { 
  startDailyReportCron, 
  triggerManualReport,
  generateAndSendDailyReport 
};