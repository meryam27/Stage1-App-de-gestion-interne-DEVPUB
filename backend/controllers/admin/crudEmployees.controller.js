const User = require("../../models/user");
const Project = require("../../models/project");
const Task = require("../../models/task");
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const Notification = require('../../models/notification');
const multer = require("multer");
const asyncHandler = require("express-async-handler");
const {
  uploadUserPhoto,
  processUserPhoto,
} = require("../../middlewares/upload");

exports.getAllEmployeesWithProjects = async (req, res) => {
  try {
    const employees = await User.find({
      $or: [{ role: "employee" }, { role: "manager" }],
    })
      .select(
        " _id name position profilePhoto profilePhotoThumb email cin role "
      ) // Ajout de profilePhotoThumb
      .lean();

    const employeesWithProjects = await Promise.all(
      employees.map(async (employee) => {
        const projects = await Project.find({ assignedEmployees: employee._id })
          .select("logo")
          .lean();

        // Construire les URLs complets pour les photos
        const baseUrl = `${req.protocol}://${req.get("host")}/public/`;

        return {
          ...employee,
          profilePhoto: employee.profilePhoto
            ? baseUrl + employee.profilePhoto
            : null,
          profilePhotoThumb: employee.profilePhotoThumb
            ? baseUrl + employee.profilePhotoThumb
            : null,
          projects: projects.map((project) => ({
            logo: project.logo ? baseUrl + project.logo : null,
            thumbnail: project.thumbnail ? baseUrl + project.thumbnail : null,
          })),
        };
      })
    );

    res.status(200).json(employeesWithProjects);
  } catch (error) {
    console.error("Error fetching employees:", error);
    res.status(500).json({ message: "Server error while fetching employees" });
  }
};

//details d'un employe

exports.getEmployeeDetails = async (req, res) => {
  try {
    const employeeId = req.params.id;
    const baseUrl = `${req.protocol}://${req.get("host")}/public/`;

    // Récupérer les détails de l'employé
    const employee = await User.findById(employeeId)
      .select(
        " _id name position email cin profilePhoto profilePhotoThumb role"
      )
      .lean();

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    // Récupérer les projets assignés avec plus de détails
    const projects = await Project.find({ assignedEmployees: employeeId })
      .select(
        "_id name company priority status priority progression assignedEmployees logo thumbnail"
      )
      .lean();

    // Formater la réponse
    const response = {
      employee: {
        ...employee,
        profilePhoto: employee.profilePhoto
          ? baseUrl + employee.profilePhoto
          : null,
        profilePhotoThumb: employee.profilePhotoThumb
          ? baseUrl + employee.profilePhotoThumb
          : null,
      },
      projects: projects.map((project) => ({
        _id: project._id,
        name: project.name,
        company: project.company,
        priority: project.priority,
        status: project.status,
        priority: project.priority,
        assignedEmployees: project.assignedEmployees || [],
        progression: project.progression,
        logo: project.logo ? baseUrl + project.logo : null,
        thumbnail: project.thumbnail ? baseUrl + project.thumbnail : null,
      })),
    };

    res.status(200).json(response);
  } catch (error) {
    console.error("Error fetching employee details:", error);
    res.status(500).json({
      message: "Server error while fetching employee details",
      error: error.message,
    });
  }
};

exports.createEmployee = async (req, res) => {
  try {
    // Middleware pour gérer l'upload de photo
    const baseUrl="http://localhost:5001";
    const io = req.app.get('io');;
    uploadUserPhoto(req, res, async function (err) {
      if (err instanceof multer.MulterError) {
        // Erreur de Multer (ex: fichier trop volumineux)
        return res.status(400).json({ message: err.message });
      } else if (err) {
        // Autres erreurs
        return res.status(400).json({ message: err.message });
      }

      // Traitement de la photo si elle existe
      if (req.file) {
        await processUserPhoto(req, res, () => {});
      }

      // Validation des données requises
      const { name, email, password, position, cin, role } = req.body;
      if (!name || !email || !position || !cin || !password || !role) {
        // Supprimer le fichier uploadé si la validation échoue
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({
          message: "Tous les champs obligatoires doivent être remplis",
        });
      }

      // Vérifier si l'email existe déjà
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: "Cet email est déjà utilisé" });
      }

      const existingCin = await User.findOne({ cin });
      if (existingCin) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: "Cet cin est déjà utilisé" });
      }
      // Créer le nouvel employé
      const newEmployee = new User({
        name,
        email,
        password,
        position,
        cin,
        role, // Définit automatiquement le rôle
        profilePhoto: req.file?.profilePhoto || null,
        profilePhotoThumb: req.file?.profilePhotoThumb || null,
      });

      // Sauvegarder dans la base de données
      await newEmployee.save();

          // Créer une notification
      const notification = new Notification({
        recipient: newEmployee._id,
        message: `Bienvenue dans l'équipe DEVPUB, ${newEmployee.name}! Votre compte a été créé.`,
        type: 'account_created'
      });
      await notification.save();

         // Notifier tous les managers
      const managers = await User.find({ role: 'manager' });
      managers.forEach(async (manager) => {
        const managerNotification = new Notification({
          recipient: manager._id,
          message: `Un nouvel employé a été ajouté: ${newEmployee.name}`,
          type: 'new_employee'
        });
        await managerNotification.save();
        
        // Émettre l'événement Socket.IO
        
        io.to(`user_${manager._id}`).emit('new_notification', managerNotification);
      });
      

      // Réponse avec les données créées (sans le mot de passe)
   
       const employeeResponse = {
        _id: newEmployee._id,
        name: newEmployee.name,
        email: newEmployee.email,
        position: newEmployee.position,
        cin: newEmployee.cin,
        role: newEmployee.role,
        profilePhoto:newEmployee.profilePhoto? baseUrl+'/public/'+newEmployee.profilePhoto:"",
        createdAt: newEmployee.createdAt,
        projects: [] // Ajout d'un tableau projects vide pour la compatibilité
      };

      io.emit('new_employee',employeeResponse);
      res.status(201).json({
        message: "Employé créé avec succès",
        employee: employeeResponse,
      });
    });
  } catch (error) {
    // Nettoyage en cas d'erreur
    if (req.file) fs.unlinkSync(req.file.path);
    console.error("Error creating employee:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la création de l'employé",
      error: error.message,
    });
  }
};

exports.deleteEmployee = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const employeeId = req.params.id;

    // 1. Vérifier si l'employé existe
    const employee = await User.findById(employeeId).session(session);
    if (!employee) {
      await session.abortTransaction();
      return res.status(404).json({ message: "Employé non trouvé" });
    }

    // 2. Supprimer les fichiers de photo de profil s'ils existent
    if (
      employee.profilePhoto &&
      employee.profilePhoto !== "default-avatar.png"
    ) {
      const photoPath = path.join("public", employee.profilePhoto);
      const thumbPath = employee.profilePhotoThumb
        ? path.join("public", employee.profilePhotoThumb)
        : null;

      if (thumbPath) {
        // Supprime les deux fichiers en parallèle
        await Promise.all([
          fs.promises
            .unlink(photoPath)
            .catch((err) => console.error("Error deleting photo:", err)),
          fs.promises
            .unlink(thumbPath)
            .catch((err) => console.error("Error deleting thumbnail:", err)),
        ]);
      } else {
        // Supprime uniquement la photo si la miniature n'existe pas
        await fs.promises
          .unlink(photoPath)
          .catch((err) => console.error("Error deleting photo:", err));
      }
    }

    // 3. Retirer l'employé des projets assignés
    await Project.updateMany(
      { assignedEmployees: employeeId },
      { $pull: { assignedEmployees: employeeId } },
      { session }
    );

    // 4. Mettre à jour les tâches assignées (les désassigner)
    /* await Task.updateMany(
      { assignedTo: employeeId },
      { $set: { assignedTo: null } },
      { session }
    );*/
   

    await Task.deleteMany({ assignedTo: employeeId }, { session });

    // 5. Supprimer l'employé
    await User.deleteOne({ _id: employeeId }).session(session);

    // 6. Valider la transaction
  


      // Créer des notifications pour tous les employés et managers
    // const allRecipients = await User.find({
    //   $or: [{ role: 'employee' }, { role: 'manager' }],
    //   _id: { $ne: employeeId }
    // });
      const allRecipients = await User.find({
          role: { $in: ["employee", "manager"] }
        }).select('_id name email');

      const usersToNotify = allRecipients.filter(recipient => 
      !employeeId || !recipient._id.equals(employeeId)
    );
    
     usersToNotify.forEach(async (user) => {
      const notification = new Notification({
        recipient: user._id,
        message: `L'employé ${employee.name} a été supprimé du système de DEVPUB.`,
        type: 'employee_deleted'
      });
      await notification.save();
      
      // Émettre l'événement Socket.IO
      const io = req.app.get('io');
      io.to(`user_${user._id}`).emit('new_notification', notification);
     
    });


      await session.commitTransaction();
    res.status(200).json({
      message: "Employé supprimé avec succès",
      deletedEmployee: {
        id: employee._id,
        name: employee.name,
        email: employee.email,
      },
    });
  } catch (error) {
    // En cas d'erreur, annuler la transaction
    await session.abortTransaction();

    console.error("Erreur lors de la suppression:", error);
    res.status(500).json({
      message: "Erreur lors de la suppression de l'employé",
      error: error.message,
    });
  } finally {
    session.endSession();
  }
};

// exports.updateEmployee = asyncHandler(async (req, res) => {
//   const employee = await User.findById(req.params.id);
//   if (!employee) {
//     return res.status(404).json({ message: "Employé non trouvé" });
//   }
// const baseUrl=`${req.protocol}://${req.get("host")}/public/`;
//   // Préparer les updates
//   const updates = {
//     name: req.body.name,
//     email: req.body.email || employee.email,
//     position: req.body.position || employee.position,
//     cin: req.body.cin || employee.cin,
//     role: req.body.role || employee.role,
//     removePhoto: req.body.removePhoto === "true" ? true : false,
//     updatedAt: new Date(),
//   };

//   // Gestion de la suppression des anciennes photos
//   const oldPhoto = employee.profilePhoto;
//   //const oldThumb = employee.profilePhotoThumb;

//   // Gestion de la photo
//   if (req.file?.profilePhoto) {
//     // Utiliser directement le chemin du middleware
//     updates.profilePhoto = req.file.profilePhoto;
//     updates.profilePhotoThumb = req.file.profilePhotoThumb;

//     // Supprimer les anciennes photos si elles existent et ne sont pas des photos par défaut
//     if (oldPhoto) {
//       const fullPhotoPath = path.join("public", oldPhoto);
//       //const fullThumbPath = path.join('public', oldThumb);

//       if (fs.existsSync(fullPhotoPath)) fs.unlinkSync(fullPhotoPath);
//       else
//         res.json({
//           message: "photo n'existe pas physiquemnt su le path indiquer",
//         });
//       // if (fs.existsSync(fullThumbPath)) fs.unlinkSync(fullThumbPath);
//     }
//   } else if (updates.removePhoto) {
//     updates.profilePhoto = null;
//     // updates.profilePhotoThumb = "";

//     // Supprimer les anciennes photos si elles existent et ne sont pas des photos par défaut
//     if (oldPhoto) {
//       const fullPhotoPath = path.join("public", oldPhoto);
//       // const fullThumbPath = path.join('public', oldThumb);

//       if (fs.existsSync(fullPhotoPath)) fs.unlinkSync(fullPhotoPath);
//       // if (fs.existsSync(fullThumbPath)) fs.unlinkSync(fullThumbPath);
//     }
//   }

//   // Mise à jour
//   const updatedEmployee = await User.findByIdAndUpdate(req.params.id, updates, {
//     new: true,
//   }).select("-password");

//   // Préparer la réponse sans reconstruire l'URL
//   const response = updatedEmployee.toObject();
//   response.profilePhoto=response.profilePhoto?baseUrl+response.profilePhoto:response.profilePhoto;

//    // Créer une notification pour l'employé
//   const notification = new Notification({
//     recipient: employee._id,
//     message: `Votre profil a été mis à jour par l'administrateur.`,
//     type: 'profile_updated'
//   });
//   await notification.save();
  
//     // Émettre l'événement Socket.IO
//   const io = req.app.get('io');
//   io.to(`user_${employee._id}`).emit('employee_updated', response);
//   io.to(`user_${employee._id}`).emit('new_notification', notification);
  
  

//     // Notification pour tous les managers
//   const managers = await User.find({ role: 'manager' }).select('_id');
//   managers.forEach(manager => {
//     const managerNotification = new Notification({
//       recipient: manager._id,
//       sender: req.user._id,
//       message: `Le profil de ${employee.name} a été modifié`,
//       type: 'employee_update'
//     });
//     managerNotification.save();
//     io.to(`user_${manager._id}`).emit('new_notification', managerNotification);
//   });



//   res.status(200).json({
//     message: "Employé mis à jour avec succès",
//     employee: response,
//   });
// });




exports.updateEmployee = asyncHandler(async (req, res) => {
  const employee = await User.findById(req.params.id);
  if (!employee) {
    return res.status(404).json({ message: "Employé non trouvé" });
  }

  const baseUrl = `${req.protocol}://${req.get("host")}/public/`;

  // Récupérer et normaliser les projets assignés depuis le body
  let assignedProjectsIds = req.body.assignedProjectsIds;

  console.log("Raw assignedProjectsIds:", assignedProjectsIds);
  console.log("Type:", typeof assignedProjectsIds);

//assignedProjectsIds = assignedProjectsIds?.filter(id => mongoose.Types.ObjectId.isValid(id));

  // Gestion des différents formats possibles
  if (!assignedProjectsIds) {
    assignedProjectsIds = [];
  } else if (typeof assignedProjectsIds === "string") {
    // Si c'est une chaîne avec des virgules, la convertir en tableau
    if (assignedProjectsIds.includes(',')) {
      assignedProjectsIds = assignedProjectsIds.split(',').map(id => id.trim()).filter(id => id);
    } else {
      // Si c'est une seule chaîne ID
      assignedProjectsIds = [assignedProjectsIds];
    }
  } else if (!Array.isArray(assignedProjectsIds)) {
    assignedProjectsIds = [];
  }

  console.log("Processed assignedProjectsIds:", assignedProjectsIds);

  // RÉCUPÉRER LES ANCIENS PROJETS ASSIGNÉS VIA LE MODÈLE PROJECT
  const oldAssignedProjects = await Project.find({ 
    assignedEmployees: employee._id 
  }).select('_id');

  const oldAssignedProjectIds = oldAssignedProjects.map(p => p._id.toString());

  // Préparer les updates
  const updates = {
    name: req.body.name,
    email: req.body.email || employee.email,
    position: req.body.position || employee.position,
    cin: req.body.cin || employee.cin,
    role: req.body.role || employee.role,
    removePhoto: req.body.removePhoto === "true" ? true : false,
    //assignedProjects :assignedProjectsIds,
    updatedAt: new Date(),
    
  };

  // Gestion de la photo
  const oldPhoto = employee.profilePhoto;

  if (req.file?.profilePhoto) {
    updates.profilePhoto = req.file.profilePhoto;
    updates.profilePhotoThumb = req.file.profilePhotoThumb;

    if (oldPhoto && oldPhoto !== "default-avatar.png") {
      const fullPhotoPath = path.join("public", oldPhoto);
      if (fs.existsSync(fullPhotoPath)) {
        try {
          fs.unlinkSync(fullPhotoPath);
        } catch (error) {
          console.error("Erreur lors de la suppression de l'ancienne photo:", error);
        }
      }
    }
  } else if (updates.removePhoto) {
    updates.profilePhoto = "default-avatar.png";
    if (oldPhoto && oldPhoto !== "default-avatar.png") {
      const fullPhotoPath = path.join("public", oldPhoto);
      if (fs.existsSync(fullPhotoPath)) {
        try {
          fs.unlinkSync(fullPhotoPath);
        } catch (error) {
          console.error("Erreur lors de la suppression de l'ancienne photo:", error);
        }
      }
    }
  }

  // Mise à jour de l'employé (sans modifier assignedProjects dans User)
  const updatedEmployee = await User.findByIdAndUpdate(
    req.params.id, 
    updates, 
    
    { new: true }
  ).select("-password");

  await User.findByIdAndUpdate(employee._id, {
  $set: { assignedProjects: assignedProjectsIds },
});

  // Préparer la réponse
  const response = updatedEmployee.toObject();
  response.profilePhoto = response.profilePhoto ? baseUrl + response.profilePhoto : baseUrl + "default-avatar.png";

  const io = req.app.get('io');

  // Détecter les changements d'assignation
  const newAssignedProjects = assignedProjectsIds;

  const removedProjects = oldAssignedProjectIds.filter(
    id => !newAssignedProjects.includes(id)
  );

  const addedProjects = newAssignedProjects.filter(
    id => !oldAssignedProjectIds.includes(id)
  );

  console.log("Removed projects:", removedProjects);
  console.log("Added projects:", addedProjects);

  // MISE À JOUR DES PROJETS - Synchronisation des employés assignés
  if (removedProjects.length > 0 || addedProjects.length > 0) {
    try {
      // Valider et nettoyer les IDs
      const validRemovedProjects = removedProjects.filter(id => 
        id && mongoose.Types.ObjectId.isValid(id)
      );
      const validAddedProjects = addedProjects.filter(id => 
        id && mongoose.Types.ObjectId.isValid(id)
      );

      // Retirer l'employé des projets désassignés
      if (validRemovedProjects.length > 0) {
        await Project.updateMany(
          { _id: { $in: validRemovedProjects } },
          { $pull: { assignedEmployees: employee._id } }
        );
      }

      // Ajouter l'employé aux nouveaux projets assignés
      if (validAddedProjects.length > 0) {
        await Project.updateMany(
          { _id: { $in: validAddedProjects } },
          { $addToSet: { assignedEmployees: employee._id } }
        );
      }
    } catch (error) {
      console.error("Erreur lors de la synchronisation des projets:", error);
      return res.status(400).json({
        message: "Erreur lors de la mise à jour des assignations de projets",
        error: error.message
      });
    }
  }

  // RÉCUPÉRER LES NOUVEAUX PROJETS ASSIGNÉS POUR LA RÉPONSE
  const newProjects = await Project.find({ 
    assignedEmployees: employee._id 
  }).select('name description company status priority logo');

  // Ajouter l'URL complète pour les logos des projets
  const projectsWithUrls = newProjects.map(project => {
    const projectObj = project.toObject();
    projectObj.logo = projectObj.logo ? baseUrl + projectObj.logo : null;
    return projectObj;
  });
const sender = await User.findById(req.user._id).select("_id name");

  response.assignedProjects = projectsWithUrls;

  // Notification pour l'employé modifié
  const employeeNotification = new Notification({
    recipient: employee._id,
    sender: sender._id,
    message: `Votre profil a été mis à jour par l'administrateur ${sender.name}.`,
    type: 'profile_updated'
  });
  await employeeNotification.save();

  // Notifications pour les changements d'assignation aux projets
  if (removedProjects.length > 0 || addedProjects.length > 0) {

    // Notifications pour les projets retirés
    for (const projectId of removedProjects) {
      if (!mongoose.Types.ObjectId.isValid(projectId)) continue;
      
      const project = await Project.findById(projectId);
      if (project) {
        // Notification à l'employé
        const unassignNotification = new Notification({
          recipient: employee._id,
          sender: req.user._id,
          project: projectId,
          message: `Vous avez été retiré du projet "${project.name}" par ${sender.name}`,
          type: "project_unassigned"
        });
        await unassignNotification.save();
        io.to(`user_${employee._id}`).emit('new_notification', unassignNotification);

        // Notification aux managers du projet
        const projectManagers = await User.find({
          role: 'manager',
          assignedProjects: projectId
        });

        for (const manager of projectManagers) {
          const managerNotification = new Notification({
            recipient: manager._id,
            sender: req.user._id,
            project: projectId,
            message: `${employee.name} a été retiré du projet "${project.name}" par ${sender.name}`,
            type: "project_team_updated"
          });
          await managerNotification.save();
          io.to(`user_${manager._id}`).emit('new_notification', managerNotification);
        }

        // Notification aux autres membres du projet (sauf l'employé retiré)
        const remainingMembers = await User.find({
          _id: { $ne: employee._id },
          assignedProjects: projectId
        });

        for (const member of remainingMembers) {
          const memberNotification = new Notification({
            recipient: member._id,
            sender: req.user._id,
            project: projectId,
            message: `${employee.name} a été retiré du projet "${project.name}"`,
            type: "project_team_updated"
          });
          await memberNotification.save();
          io.to(`user_${member._id}`).emit('new_notification', memberNotification);
        }

        // Émettre l'événement de mise à jour du projet
        const updatedProject = await Project.findById(projectId)
          .populate('assignedEmployees', 'name position profilePhoto')
          .lean();
        
        // Ajouter les URLs aux photos de profil
        if (updatedProject.assignedEmployees) {
          updatedProject.assignedEmployees = updatedProject.assignedEmployees.map(emp => ({
            ...emp,
            profilePhoto: emp.profilePhoto ? baseUrl + emp.profilePhoto : baseUrl + "default-avatar.png"
          }));
        }
        
        io.to(`project_${projectId}`).emit('project_updated', updatedProject);
      }
    }

    // Notifications pour les nouveaux projets assignés
    for (const projectId of addedProjects) {
      if (!mongoose.Types.ObjectId.isValid(projectId)) continue;
      
      const project = await Project.findById(projectId);
      if (project) {
        // Notification à l'employé
        const assignNotification = new Notification({
          recipient: employee._id,
          sender: req.user._id,
          project: projectId,
          message: `Vous avez été assigné au projet "${project.name}" par ${sender.name}`,
          type: "project_assigned"
        });
        await assignNotification.save();
       io.to(`user_${employee._id}`).emit('new_notification', assignNotification);

        // Notification aux autres membres du projet
        const projectMembers = await User.find({
          _id: { $ne: employee._id },
          assignedProjects: projectId
        });

        for (const member of projectMembers) {
          const memberNotification = new Notification({
            recipient: member._id,
            sender: req.user._id,
            project: projectId,
            message: `${employee.name} a rejoint le projet "${project.name}"`,
            type: "project_team_updated"
          });
          await memberNotification.save();
          io.to(`user_${member._id}`).emit('new_notification', memberNotification);
        }

        // Émettre l'événement de mise à jour du projet
        const updatedProject = await Project.findById(projectId)
          .populate('assignedEmployees', 'name position profilePhoto')
          .lean();
        
        // Ajouter les URLs aux photos de profil
        if (updatedProject.assignedEmployees) {
          updatedProject.assignedEmployees = updatedProject.assignedEmployees.map(emp => ({
            ...emp,
            profilePhoto: emp.profilePhoto ? baseUrl + emp.profilePhoto : baseUrl + "default-avatar.png"
          }));
        }
        
        io.to(`project_${projectId}`).emit('project_updated', updatedProject);
        io.to(`user_${employee._id}`).emit('project_assigned',  {
          project: updatedProject,
          notification: assignNotification});
      }
    }
  }

  // Émettre les événements Socket.IO
  io.to(`user_${employee._id}`).emit('employee_updated', response);
  io.to(`user_${employee._id}`).emit('new_notification', employeeNotification);

  // Rafraîchir la liste des projets pour tous les concernés
  if (removedProjects.length > 0 || addedProjects.length > 0) {
    const allConcernedUsers = [
      employee._id,
      ...(await User.find({
        $or: [
          { assignedProjects: { $in: [...removedProjects, ...addedProjects] } },
          { role: 'manager' }
        ]
      }).distinct('_id'))
    ];

    allConcernedUsers.forEach(userId => {
      io.to(`user_${userId}`).emit('refresh_projects');
    });
  }

  // Notification pour tous les managers
  const managers = await User.find({ role: 'manager' }).select('_id');
  for (const manager of managers) {
    const managerNotification = new Notification({
      recipient: manager._id,
      sender: req.user._id,
      message: `Le profil de ${employee.name} a été modifié`,
      type: 'employee_update'
    });
    await managerNotification.save();
    io.to(`user_${manager._id}`).emit('new_notification', managerNotification);
  }

  res.status(200).json({
    message: "Employé mis à jour avec succès",
    employee: response,
  });
});

// Route pour récupérer tous les projets (utile pour le frontend)
exports.getProjects = asyncHandler(async (req, res) => {
  try {
    const projects = await Project.find()
      .select('name description company status priority assignedEmployees logo')
      .populate('assignedEmployees', 'name position')
      .sort({ createdAt: -1 });
    
    const baseUrl = `${req.protocol}://${req.get("host")}/public/`;
    
    // Ajouter l'URL complète pour les logos
    const projectsWithUrls = projects.map(project => {
      const projectObj = project.toObject();
      projectObj.logo = projectObj.logo ? baseUrl + projectObj.logo : null;
      return projectObj;
    });
    
    res.json({
      success: true,
      data: projectsWithUrls
    });
  } catch (error) {
    console.error("Error fetching projects:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors du chargement des projets"
    });
  }
});



// Ajout de la réinitialisation du mot de passe
exports.resetPassword = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;

  const employee = await User.findById(id);
  if (!employee) {
    return res.status(404).json({ message: "Employé non trouvé" });
  }

  employee.password = newPassword;

  await employee.save();

  res.status(200).json({
    message: "Mot de passe réinitialisé avec succès",
  });
});

