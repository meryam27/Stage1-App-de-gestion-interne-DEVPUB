const PDFDocument = require('pdfkit');
const fs = require('fs');

async function generateDailyReport(data) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const chunks = [];
      
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // En-tête du document
      doc.fontSize(20).text('Rapport Quotidien - DEVPUB', 50, 50);
      doc.fontSize(12).text(`Date: ${data.date}`, 50, 80);
      doc.moveDown(2);

      // Section de résumé
      doc.fontSize(16).text('Résumé de la journée', 50, 120);
      doc.fontSize(10)
        .text(`• Employés: ${data.summary.employees} | Managers: ${data.summary.managers} | Admins: ${data.summary.admins}`)
        .text(`• ${data.summary.employeesValidated}/${data.summary.employees} employés ont validé leur journée`)
        .text(`• Tâches quotidiennes: ${data.summary.totalTasksCompleted}/${data.summary.totalTasks} complétées`)
        .text(`• Tâches en retard: ${data.summary.lateTasks}`)
        .text(`• Projets: ${data.summary.projectsCount} projets actifs`);
      doc.moveDown();

      // Tâches quotidiennes
      doc.addPage();
      doc.fontSize(16).text('Tâches Quotidiennes', 50, 50);
      
      doc.fontSize(12).text('Complétées:', 50, 80);
      data.dailyTasks.completed.forEach((task, i) => {
        const y = 100 + (i * 15);
        doc.fontSize(10).text(`✓ ${task.title} - ${task.assignedTo.name} - ${task.project.name}`, 50, y);
      });
      
      if (data.dailyTasks.pending.length > 0) {
        doc.fontSize(12).text('En attente:', 50, 100 + (data.dailyTasks.completed.length * 15) + 20);
        data.dailyTasks.pending.forEach((task, i) => {
          const y = 100 + (data.dailyTasks.completed.length * 15) + 40 + (i * 15);
          doc.fontSize(10).text(`○ ${task.title} - ${task.assignedTo.name} - ${task.project.name}`, 50, y);
        });
      }
      doc.moveDown();

      // Tâches longues
      doc.addPage();
      doc.fontSize(16).text('Tâches Longues', 50, 50);
      
      if (data.longTasks.inProgress.length > 0) {
        doc.fontSize(12).text('En cours:', 50, 80);
        data.longTasks.inProgress.forEach((task, i) => {
          const y = 100 + (i * 15);
          doc.fontSize(10)
            .text(`↻ ${task.title} - ${task.assignedTo.name}`, 50, y)
            .text(`   Progression: ${task.progress}% - Projet: ${task.project.name}`, 65, y + 10);
        });
      }
      
      if (data.longTasks.late.length > 0) {
        const startY = 80 + (data.longTasks.inProgress.length * 25) + 20;
        doc.fontSize(12).text('En retard:', 50, startY);
        data.longTasks.late.forEach((task, i) => {
          const y = startY + 20 + (i * 20);
          doc.fontSize(10)
            .text(`⚠ ${task.title} - ${task.assignedTo.name}`, 50, y)
            .text(`   Projet: ${task.project.name} - Échéance: ${task.deadline.toLocaleDateString('fr-FR')}`, 65, y + 10);
        });
      }
      doc.moveDown();

      // Progression des employés
      doc.addPage();
      doc.fontSize(16).text('Progression des Employés', 50, 50);
      
      data.employeeProgress.forEach((emp, empIndex) => {
        const y = 80 + (empIndex * 60);
        doc.fontSize(12).text(`${emp.name} (${emp.position}, ${emp?.role})`, 50, y);
        doc.fontSize(10).text(`Tâches quotidiennes: ${emp.dailyTasksCompleted}/${emp.totalDailyTasks} complétées`, 65, y + 15);
        
        if (emp.longTasksProgress.length > 0) {
          doc.text('Tâches longues:', 65, y + 30);
          emp.longTasksProgress.forEach((task, taskIndex) => {
            doc.text(`• ${task.title}: ${task.progress}% (${task.status}) - ${task.project}`, 80, y + 45 + (taskIndex * 12));
          });
        }
      });
      doc.moveDown();

      // Activités des administrateurs et managers
      doc.addPage();
      doc.fontSize(16).text('Activités Administrateurs/Managers', 50, 50);
      
      data.adminActivities.forEach((activity, i) => {
        const y = 70 + (i * 30);
        doc.fontSize(10)
          .text(`• ${activity.time} - ${activity.sender}: ${activity.message}`, 50, y);
      });

      // Finaliser le document
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

module.exports = { generateDailyReport };