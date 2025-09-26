// Dans votre fichier de routes (ex: routes/reports.js)
const express = require('express');
const router = express.Router();
const { triggerManualReport } = require('../utils/dailyReportCron');
const authMiddleware = require("../middlewares/auth.middleware");


// Route pour déclencher manuellement un rapport (seulement pour les admins)
router.post('/trigger-report',authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
    }
    
    const result = await triggerManualReport();
    res.json({ 
      success: true, 
      message: `Rapport généré et envoyé à ${result.sentTo} administrateur(s)` 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Erreur lors de la génération du rapport',
      error: error.message 
    });
  }
});

module.exports = router;