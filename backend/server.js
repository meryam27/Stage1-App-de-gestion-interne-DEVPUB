require("dotenv").config();
const express = require("express");
const connectDB = require("./config/db");
const authRoutes = require("./routes/auth.routes");
const cors = require("cors");
const path = require("path");
const http = require('http');
const socketio = require('socket.io');
const messageRoutes = require("./routes/message.routes");

const reportRoutes = require('./routes/reports.routes');
const { startDailyReportCron } = require('./utils/dailyReportCron');
const notificationRoutes = require('./routes/notification.routes');
const authMiddleware = require("./middlewares/auth.middleware");
const adminDashboardRoutes = require("./routes/admin/dashboard.routes");
const profileRoutes = require("./routes/profile.routes");
const projectRoutes = require("./routes/admin/crudProjet.routes");
const tasksRoutes = require("./routes/admin/crudTasks.routes");
const employeesRoutes = require("./routes/admin/crudEmployees.routes");
const employeDashboard = require("./routes/employee/dashboard_employee.routes");
const projectEmployeRoute = require("./routes/employee/projects.routes");
const taskEmployeRoute = require("./routes/employee/task.routes");
//const getEmployeTask = require("./routes/employee/task.routes");
const getUsersStats = require("./routes/employee/dashboard_employee.routes");
const app = express();
const server = http.createServer(app);







app.use(express.urlencoded({ extended: true }));


connectDB();

app.use(cors({
  origin: ["http://localhost:5174","http://localhost:5173","http://localhost:5175"], // ou ajouter d'autres origins si besoin
  credentials: true
}));

app.use(express.json());


const io = socketio(server, {
  cors: {
    origin: ["http://localhost:5174","http://localhost:5173","http://localhost:5175"], // Remplacez par l'URL de votre frontend
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Importez la fonction checkDayValidations
const taskEmployee = require("./controllers/employee/task.controller");
const cron = require('node-cron');

// Initialisez le CRON scheduler
if (process.env.NODE_ENV === 'production') {
  // Planifiez la vérification quotidienne à 19h05
  cron.schedule('5 19 * * *', () => taskEmployee.checkDayValidations(io));
  
  // Optionnel: Exécutez immédiatement pour le débogage en développement
  if (process.env.NODE_ENV !== 'production') {
    console.log("Exécution immédiate du vérificateur de validation (mode développement)");
    taskEmployee.checkDayValidations(io);
  }
};



// Routes
app.use("/api/auth", authRoutes); //Toutes les routes définies dans authRoutes seront préfixées par /api/auth
app.use("/api/admin/dashboard", adminDashboardRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/admin/projects", projectRoutes); //aussi pour ajouter un projet
app.use("/api/admin/employees", employeesRoutes);
app.use("/api/admin/tasks", tasksRoutes);
app.use("/public", express.static("public"));
//////////////ESPACE EMPLOYE ///////////////////////////
app.use("/api/employee/dashboard", getUsersStats);
app.use("/api/employee/projects", projectEmployeRoute);
app.use("/api/employee/tasks", taskEmployeRoute);
app.use('/api/notifications', notificationRoutes);
app.use("/api/messages", messageRoutes);
// Dans app.js ou server.js
app.use('/api/reports', reportRoutes);

// Gestion des connexions Socket.IO
io.on('connection', (socket) => {
  console.log('Nouvelle connexion Socket.IO:', socket.id);

  // Rejoindre des rooms basées sur l'userId
  socket.on('joinUserRoom', (userId) => {
    socket.join(`user_${userId}`);
    console.log(`User ${userId} a rejoint sa room`);
  });

  socket.on('disconnect', () => {
    console.log('Utilisateur déconnecté:', socket.id);
  });
});

// Exportez io pour l'utiliser dans les contrôleurs
app.set('io', io);
startDailyReportCron();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Serveur démarré sur le port ${PORT}`));


