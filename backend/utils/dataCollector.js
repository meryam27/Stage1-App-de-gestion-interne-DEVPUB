const Task = require("../models/task");
const Project = require("../models/project");
const User = require("../models/user");
const DailyValidation = require("../models/dailyValidation.model");
const Notification = require("../models/notification");

async function gatherDailyReportData() {
  const now = new Date();
  const startOfDay = new Date(now.setHours(0, 0, 0, 0));
  const endOfDay = new Date(now.setHours(23, 59, 59, 999));

  try {
    // 1. Données des utilisateurs
    const users = await User.find({
      $or: [{ role: "employee" }, { role: "manager" }, { role: "admin" }]
    }).select('name email role position');

    // 2. Validations de journée
    const dailyValidations = await DailyValidation.find({
      date: { $gte: startOfDay, $lte: endOfDay }
    }).populate('userId', 'name');

    // 3. Tâches quotidiennes du jour
    const dailyTasks = await Task.find({
      type: 'daily',
      createdAt: { $gte: startOfDay, $lte: endOfDay }
    })
    .populate('assignedTo', 'name email')
    .populate('project', 'name');

    // 4. Tâches longues (tous états)
    const longTasks = await Task.find({
      type: 'long'
    })
    .populate('assignedTo', 'name email')
    .populate('project', 'name company');

    // 5. Projets
    const projects = await Project.find()
      .populate('assignedEmployees', 'name position');

    // 6. Activités des admins/managers (depuis les notifications)
    const adminActivities = await Notification.find({
      $or: [
        { type: 'project_created' },
        { type: 'project_updated' },
        { type: 'project_deleted' },
        { type: 'employee_deleted' },
        { type: 'new_employee' },
        { type: 'employee_update' }
      ],
      createdAt: { $gte: startOfDay, $lte: endOfDay }
    })
    .populate('sender', 'name')
    .populate('recipient', 'name')
    .sort({ createdAt: -1 });

    // 7. Tâches en retard
    const lateTasks = await Task.find({
      status: 'late'
    })
    .populate('assignedTo', 'name')
    .populate('project', 'name');

    return {
      date: new Date().toLocaleDateString('fr-FR'),
      summary: {
        totalUsers: users.length,
        employees: users.filter(u => u?.role === 'employee').length,
        managers: users.filter(u => u?.role === 'manager').length,
        admins: users.filter(u => u?.role === 'admin').length,
        employeesValidated: dailyValidations.length,
        totalTasksCompleted: dailyTasks.filter(t => t.status === 'completed').length,
        totalTasks: dailyTasks.length,
        lateTasks: lateTasks.length,
        projectsCount: projects.length
      },

      dailyTasks: {
        completed: dailyTasks.filter(t => t.status === 'completed'),
        pending: dailyTasks.filter(t => t.status !== 'completed')
      },
      longTasks: {
        inProgress: longTasks.filter(t => t.status === 'inProgress'),
        completed: longTasks.filter(t => t.status === 'completed'),
        late: lateTasks,
        pending: longTasks.filter(t => t.status === 'pending')
      },
      employeeProgress: users.map(user => {
        const userTasks = dailyTasks.filter(t => 
          t.assignedTo && t.assignedTo._id.toString() === user._id.toString()
        );
        const userLongTasks = longTasks.filter(t => 
          t.assignedTo && t.assignedTo._id.toString() === user._id.toString()
        );
        
        return {
          name: user.name,
          role: user?.role,
          position: user.position,
          dailyTasksCompleted: userTasks.filter(t => t.status === 'completed').length,
          totalDailyTasks: userTasks.length,
          longTasksProgress: userLongTasks.map(t => ({
            title: t.title,
            progress: t.progress,
            status: t.status,
            project: t.project?.name
          }))
        };
      }),
      projectStatus: projects.map(proj => ({
        name: proj.name,
        company: proj.company,
        progression: proj.progression,
        status: proj.status,
        priority: proj.priority,
        assignedEmployees: proj.assignedEmployees.length,
        startDate: proj.startDate,
        endDate: proj.endDate
      })),
      adminActivities: adminActivities.map(act => ({
        type: act.type,
        message: act.message,
        sender: act.sender?.name || 'Système',
        recipient: act.recipient?.name,
        time: act.createdAt.toLocaleTimeString('fr-FR')
      })),
      dailyValidations: dailyValidations.map(dv => ({
        user: dv.userId.name,
        allTasksCompleted: dv.allTasksCompleted,
        completedTasks: dv.completedTasks,
        totalTasks: dv.totalTasks,
        validatedAt: dv.validatedAt.toLocaleTimeString('fr-FR')
      }))
    };
  } catch (error) {
    console.error('Erreur lors de la collecte des données:', error);
    throw error;
  }
}

module.exports = { gatherDailyReportData };