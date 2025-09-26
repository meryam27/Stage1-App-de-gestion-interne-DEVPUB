const Project = require("../../models/project");
const User = require("../../models/user");
const Task = require("../../models/task");
const mongoose = require("mongoose");
const Notification = require("../../models/notification");

const {
  uploadProjectLogo: upload,
  processProjectLogo: processImage,
} = require("../../middlewares/upload");
const fs = require("fs");
const path = require("path");

const buildImageUrls = (req, project) => {
  const baseUrl = `${req.protocol}://${req.get("host")}`;

  // Si le chemin commence déjà par "uploads/"
  if (project.logo && project.logo.startsWith("uploads/")) {
    return {
      logoUrl: project.logo ? `${baseUrl}/public/${project.logo}` : null,
      thumbnailUrl: project.thumbnail
        ? `${baseUrl}/public/${project.thumbnail}`
        : null,
    };
  } else {
    // Pour la rétrocompatibilité avec les anciens chemins
    return {
      logoUrl: project.logo ? `${baseUrl}/public/${project.logo}` : null,
      thumbnailUrl: project.thumbnail
        ? `${baseUrl}/public/${project.thumbnail}`
        : null,
    };
  }
};

// CREATE - Créer un nouveau projet avec upload d'image
exports.createProject = async (req, res) => {
  try {
    upload(req, res, async (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message,
        });
      }

      await processImage(req, res, async () => {
        const {
          name,
          description,
          company,
          city,
          endDate,
          priority,
          assignedEmployeesCINs,
          startDate,
        } = req.body;

        // Validation
        if (!name || !company || !city) {
          if (req.file) fs.unlinkSync(req.file.path); // Nettoyer si échec validation
          return res.status(400).json({
            success: false,
            message: "Les champs name, company et city sont obligatoires",
          });
        }

        // Création du projet
        const newProject = new Project({
          name,
          description,
          company,
          city,
          endDate,
          priority,
          startDate,
          logo: req.file?.logoPath || null,
          thumbnail: req.file?.logoPath || null,
        });

        // Assignation des employés (inchangé)
        if (assignedEmployeesCINs?.length > 0) {
          const employees = await User.find({
            cin: { $in: assignedEmployeesCINs },
            $or: [{ role: "employee" }, { role: "manager" }],
          }).select("_id cin");

          if (employees.length !== assignedEmployeesCINs.length) {
            const missingCINs = assignedEmployeesCINs.filter(
              (cin) => !employees.some((e) => e.cin === cin)
            );
            if (req.file) {
              fs.unlinkSync(req.file.path);
              if (req.file.thumbnail) {
                fs.unlinkSync(path.join("public", req.file.thumbnailPath));
              }
            }
            return res.status(404).json({
              success: false,
              message: "Certains CINs ne correspondent à aucun employé",
              missingCINs,
            });
          }
          newProject.assignedEmployees = employees.map((emp) => emp._id);
            await User.updateMany(
            { _id: { $in: assignedEmployees } },
            { $addToSet: { assignedProjects: newProject._id } }
          );
        }

        await newProject.save();

        const io = req.app.get("io");
        const projectWithUrls = {
          ...newProject.toObject(),
          ...buildImageUrls(req, newProject),
        };
        io.to(`user_${req.user._id}`).emit("project_created", projectWithUrls);
        // Émettre une notification aux employés assignés
        if (newProject.assignedEmployees.length > 0) {
          const sender = await User.findById(req.user._id).select("name");
          const notificationPromises = newProject.assignedEmployees.map(
            async (employeeId) => {
              const notification = new Notification({
                recipient: employeeId,
                sender: req.user._id, //celui qui a creer le projet
                project: newProject._id,
                message: ` "${sender.name}" vous a été assigné un  nouveau projet "${newProject.name} "`,
                type: "project_created",
              });
              await notification.save();
              io.to(`user_${employeeId}`).emit(
                "project_created",
                projectWithUrls
              );

              // Envoyer la notification via Socket.IO
              io.to(`user_${employeeId}`).emit(
                "new_notification",
                notification
              );
              io.to(`user_${employeeId}`).emit("refresh_projects");
            }
          );

          await Promise.all(notificationPromises);
        }

        res.status(201).json({
          success: true,
          message: "Projet créé avec succès",
          data: projectWithUrls,
        });
      });
    });
  } catch (error) {
    console.error("Error creating project:", error);
    if (req.file) {
      fs.unlinkSync(req.file.path);
      if (req.file.thumbnail) {
        fs.unlinkSync(path.join("public", req.file.thumbnail));
      }
    }
    //  res.status(500).json({
    //   success: false,
    //   message: "Erreur serveur lors de la création",
    // });
  }
};

// READ - Obtenir tous les projets (version simplifiée pour les cartes)
exports.getAllProjectsForCards = async (req, res) => {
  try {
    const projects = await Project.find()
      .populate({
        path: "assignedEmployees",
        select: " _id profilePhoto profilePhotoThumb name position cin email",
        match: { role: { $in: ["employee", "manager"] } },
      })
      .select(
        "name logo  thumbnail city priority status progression company description startDate endDate assignedEmployees"
      )
      .sort({ createdAt: -1 })
      .lean();

    const baseUrl = `${req.protocol}://${req.get("host")}/public`;
    const formattedProjects = projects.map((project) => {
      const { logoUrl, thumbnailUrl } = buildImageUrls(req, project);
      return {
        ...project,
        logoUrl,
        thumbnailUrl,
        assignedEmployees:
          project.assignedEmployees?.map((emp) => ({
            _id: emp._id,
            name: emp.name,
            position: emp.position,
            profilePhoto: emp.profilePhoto
              ? `${baseUrl}/${emp.profilePhoto}`
              : null,
            profilePhotoThumb: emp.profilePhotoThumb
              ? `${baseUrl}/${emp.profilePhotoThumb}`
              : null,
          })) || [],
      };
    });

    res.json(formattedProjects);
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la récupération des projets",
    });
  }
};

exports.getProjectDetails = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate({
        path: "assignedEmployees",
        select: " _id name profilePhoto profilePhotoThumb position cin email",
        match: { role: { $in: ["employee", "manager"] } },
      })
      .select("-__v -createdAt")
      .lean();

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Projet non trouvé",
      });
    }

    const baseUrl = `${req.protocol}://${req.get("host")}`;

    // Formatage des dates
    project.startDate = project.startDate?.toISOString().split("T")[0];
    project.endDate = project.endDate?.toISOString().split("T")[0];

    // Ajout des URLs
    const { logoUrl, thumbnailUrl } = buildImageUrls(req, project);
    project.logoUrl = logoUrl;
    // project.thumbnailUrl = thumbnailUrl;
    // Formatage des employés
    project.assignedEmployees =
      project.assignedEmployees?.map((emp) => ({
        ...emp,
        profilePhoto: emp.profilePhoto
          ? `${baseUrl}/public/${emp.profilePhoto}`
          : null,
        profilePhotoThumb: emp.profilePhotoThumb
          ? `${baseUrl}/public/${emp.profilePhotoThumb}`
          : null,
      })) || [];

    res.json({
      success: true,
      data: project,
    });
  } catch (err) {
    console.error("Error fetching project details:", err);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la récupération du projet",
    });
  }
};


exports.updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      description,
      company,
      city,
      endDate,
      status,
      priority,
      removeLogo,
    } = req.body;

    let assignedEmployeesIds = req.body.assignedEmployeesIds;

    // Conversion en tableau si string
    if (typeof assignedEmployeesIds === "string") {
      assignedEmployeesIds = [assignedEmployeesIds];
    }
    if (!Array.isArray(assignedEmployeesIds)) {
      assignedEmployeesIds = [];
    }

    const project = await Project.findById(id);
    if (!project) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ 
        success: false, 
        message: "Projet non trouvé" 
      });
    }

    // Sauvegarder les anciens employés assignés
    const oldAssignedEmployees = project.assignedEmployees.map(id => id.toString());

    const oldLogo = project.logo ? path.join("public", project.logo) : null;
    const oldThumbnail = project.thumbnail ? path.join("public", project.thumbnail) : null;

    // Mise à jour des champs de base
    project.name = name || project.name;
    project.description = description || project.description;
    project.company = company || project.company;
    project.city = city || project.city;
    project.endDate = endDate || project.endDate;
    project.status = status || project.status;
    project.priority = priority || project.priority;
    project.updatedAt = new Date();

    // Gestion du logo
    if (removeLogo === "true" && project.logo) {
      if (fs.existsSync(oldLogo)) fs.unlinkSync(oldLogo);
      if (fs.existsSync(oldThumbnail)) fs.unlinkSync(oldThumbnail);
      project.logo = null;
      project.thumbnail = null;
    } else if (req.file?.logoPath) {
      if (fs.existsSync(oldLogo)) fs.unlinkSync(oldLogo);
      if (fs.existsSync(oldThumbnail)) fs.unlinkSync(oldThumbnail);
      project.logo = req.file.logoPath;
      project.thumbnail = req.file.thumbnail;
    }

    // Gestion des employés assignés
    if (assignedEmployeesIds !== undefined) {
      // Nettoyer les IDs
      const cleanedEmployeeIds = assignedEmployeesIds
        .filter((id) => id && mongoose.Types.ObjectId.isValid(id));

      if (cleanedEmployeeIds.length !== assignedEmployeesIds.length) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({
          success: false,
          message: "Certains IDs employés assignés sont invalides",
        });
      }

      // Vérifier l'existence des employés
      const employees = await User.find({
        _id: { $in: cleanedEmployeeIds },
        $or: [{ role: "employee" }, { role: "manager" }],
      }).select("_id");

      const foundIds = employees.map((emp) => emp._id.toString());
      const missingIds = cleanedEmployeeIds.filter((id) => !foundIds.includes(id));

      if (missingIds.length > 0) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(404).json({
          success: false,
          message: "Certains utilisateurs assignés n'existent pas",
          missingIds,
        });
      }

      const newAssignedEmployees = employees.map((emp) => emp._id);
      
      // NOUVEAU : Mise à jour des assignedProjects dans User
      const employeesToAdd = newAssignedEmployees.filter(
        empId => !project.assignedEmployees.includes(empId)
      );
      const employeesToRemove = project.assignedEmployees.filter(
        empId => !newAssignedEmployees.includes(empId)
      );

      // Ajouter le projet aux nouveaux employés
      if (employeesToAdd.length > 0) {
        await User.updateMany(
          { _id: { $in: employeesToAdd } },
          { $addToSet: { assignedProjects: project._id } }
        );
      }

      // Retirer le projet des employés désassignés
      if (employeesToRemove.length > 0) {
        await User.updateMany(
          { _id: { $in: employeesToRemove } },
          { $pull: { assignedProjects: project._id } }
        );
      }

      project.assignedEmployees = newAssignedEmployees;
    }

    await project.save();

    const updatedProject = await Project.findById(id)
      .populate({
        path: "assignedEmployees",
        select: "name position profilePhoto profilePhotoThumb cin email",
        match: { role: { $in: ["employee", "manager"] } },
      })
      .lean();

    const newProject = {
      ...updatedProject,
      ...buildImageUrls(req, updatedProject),
    };

    const io = req.app.get("io");

    // Détecter les changements d'assignation
    const removedEmployees = oldAssignedEmployees.filter(
      id => !project.assignedEmployees.map(e => e.toString()).includes(id)
    );

    const newAssignedEmployees = project.assignedEmployees
      .map(id => id.toString())
      .filter(id => !oldAssignedEmployees.includes(id));

    // Gestion des notifications (votre code existant reste inchangé)
    if (removedEmployees.length > 0) {
      const sender = await User.findById(req.user._id).select("name");
      const unassignPromises = removedEmployees.map(async (employeeId) => {
        const notification = new Notification({
          recipient: employeeId,
          sender: req.user._id,
          project: project._id,
          message: `Vous avez été désassigné du projet "${project.name}" par ${sender.name}`,
          type: "project_unassigned",
        });
        await notification.save();
        io.to(`user_${employeeId}`).emit("project_unassigned", {
          projectId: project._id,
          notification
        });
        io.to(`user_${employeeId}`).emit("refresh_projects");
        io.to(`user_${employeeId}`).emit("new_notification", notification);
      });
      await Promise.all(unassignPromises);
    }

    if (newAssignedEmployees.length > 0) {
      const sender = await User.findById(req.user._id).select("name");
      const assignPromises = newAssignedEmployees.map(async (employeeId) => {
        const notification = new Notification({
          recipient: employeeId,
          sender: req.user._id,
          project: project._id,
          message: `Vous avez été assigné au projet "${project.name}" par ${sender.name}`,
          type: "project_assigned",
        });
        await notification.save();
        io.to(`user_${employeeId}`).emit("project_assigned", {
          project: newProject,
          notification
        });
        io.to(`user_${employeeId}`).emit("new_notification", notification);
      });
      await Promise.all(assignPromises);
    }

    // Notifications pour les mises à jour générales
    const existingAssignedEmployees = project.assignedEmployees
      .map(id => id.toString())
      .filter(id => !newAssignedEmployees.includes(id) && !removedEmployees.includes(id));

    if (existingAssignedEmployees.length > 0) {
      const sender = await User.findById(req.user._id).select("name");
      const notificationPromises = existingAssignedEmployees.map(async (employeeId) => {
        const notification = new Notification({
          recipient: employeeId,
          sender: req.user._id,
          project: project._id,
          message: `Le projet "${project.name}" a été mis à jour par "${sender.name}"`,
          type: "project_updated",
        });
        await notification.save();
        io.to(`user_${employeeId}`).emit("new_notification", notification);
      });
      await Promise.all(notificationPromises);
    }

    // Envoyer les mises à jour générales
    const allRecipients = [req.user._id, ...project.assignedEmployees];
    allRecipients.forEach((userId) => {
      io.to(`user_${userId}`).emit("project_updated", newProject);
    });

    res.json({
      success: true,
      data: newProject,
    });
  } catch (error) {
    console.error("Error updating project:", error);
    if (req.file) {
      fs.unlinkSync(req.file.path);
      if (req.file.thumbnail) {
        fs.unlinkSync(path.join("public", req.file.thumbnail));
      }
    }
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la mise à jour",
      error: error.message,
    });
  }
};

// exports.updateProject = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const {
//       name,
//       description,
//       company,
//       city,
//       endDate,
//       status,
//       priority,
//       removeLogo,
//     } = req.body;

//     let assignedEmployeesIds = req.body.assignedEmployeesIds;

//     // Conversion en tableau si string
//     if (typeof assignedEmployeesIds === "string") {
//       assignedEmployeesIds = [assignedEmployeesIds];
//     }
//     // Forcer tableau vide si autre chose
//     if (!Array.isArray(assignedEmployeesIds)) {
//       assignedEmployeesIds = [];
//     }

//     const project = await Project.findById(id);
//     if (!project) {
//       if (req.file) fs.unlinkSync(req.file.path);
//       return res
//         .status(404)
//         .json({ success: false, message: "Projet non trouvé" });
//     }

//     // Sauvegarder les anciens employés assignés avant la mise à jour
//     const oldAssignedEmployees = project.assignedEmployees.map(id => id.toString());

//     const oldLogo = project.logo ? path.join("public", project.logo) : null;
//     const oldThumbnail = project.thumbnail
//       ? path.join("public", project.thumbnail)
//       : null;

//     // Mise à jour des champs
//     project.name = name || project.name;
//     project.description = description || project.description;
//     project.company = company || project.company;
//     project.city = city || project.city;
//     project.endDate = endDate || project.endDate;
//     project.status = status || project.status;
//     project.priority = priority || project.priority;
//     project.updatedAt = new Date();

//     // Gestion du logo
//     if (removeLogo === "true" && project.logo) {
//       if (fs.existsSync(oldLogo)) fs.unlinkSync(oldLogo);
//       if (fs.existsSync(oldThumbnail)) fs.unlinkSync(oldThumbnail);
//       project.logo = null;
//       project.thumbnail = null;
//     } else if (req.file?.logoPath) {
//       if (fs.existsSync(oldLogo)) fs.unlinkSync(oldLogo);
//       if (fs.existsSync(oldThumbnail)) fs.unlinkSync(oldThumbnail);
//       project.logo = req.file.logoPath;
//       project.thumbnail = req.file.thumbnail;
//     }

//     // Validation et nettoyage des assignedEmployeesIds
//     if (assignedEmployeesIds !== undefined) {
//       if (assignedEmployeesIds.length > 0) {
//         // Nettoyer les IDs invalides
//         const cleanedEmployeeIds = assignedEmployeesIds
//           .filter((id) => id)
//           .filter((id) => mongoose.Types.ObjectId.isValid(id));

//         if (cleanedEmployeeIds.length !== assignedEmployeesIds.length) {
//           if (req.file) fs.unlinkSync(req.file.path);
//           return res.status(400).json({
//             success: false,
//             message: "Certains IDs employés assignés sont invalides",
//           });
//         }

//         // Rechercher les employés
//         const employees = await User.find({
//           _id: { $in: cleanedEmployeeIds },
//           $or: [{ role: "employee" }, { role: "manager" }],
//         }).select("_id");

//         const foundIds = employees.map((emp) => emp._id.toString());
//         const missingIds = cleanedEmployeeIds.filter(
//           (id) => !foundIds.includes(id)
//         );

//         if (missingIds.length > 0) {
//           if (req.file) fs.unlinkSync(req.file.path);
//           return res.status(404).json({
//             success: false,
//             message:
//               "Certains utilisateurs assignés n'existent pas ou n'ont pas un rôle valide",
//             missingIds,
//           });
//         }

//         project.assignedEmployees = employees.map((emp) => emp._id);
//       } else {
//         project.assignedEmployees = [];
//       }
//     }

//     await project.save();

//     const updatedProject = await Project.findById(id)
//       .populate({
//         path: "assignedEmployees",
//         select: "name position profilePhoto profilePhotoThumb cin email",
//         match: { role: { $in: ["employee", "manager"] } },
//       })
//       .lean();

//     const newProject = {
//       ...updatedProject,
//       ...buildImageUrls(req, updatedProject),
//     };

//     const io = req.app.get("io");

//     // Détecter les employés désassignés
//     const removedEmployees = oldAssignedEmployees.filter(
//       id => !project.assignedEmployees.includes(id)
//     );

//     // Détecter les nouveaux employés assignés
//     const newAssignedEmployees = project.assignedEmployees
//       .map(id => id.toString())
//       .filter(id => !oldAssignedEmployees.includes(id));

//     // Gestion des désassignations
//     if (removedEmployees.length > 0) {
//       const sender = await User.findById(req.user._id).select("name");
      
//       const unassignPromises = removedEmployees.map(async (employeeId) => {
//         const notification = new Notification({
//           recipient: employeeId,
//           sender: req.user._id,
//           project: project._id,
//           message: `Vous avez été désassigné du projet "${project.name}" par l'administrateur ${sender.name}`,
//           type: "project_unassigned",
//         });
//         await notification.save();

//         io.to(`user_${employeeId}`).emit("project_unassigned", {
//           projectId: project._id,
//           notification
//         });

//         io.to(`user_${employeeId}`).emit("refresh_projects");
//         io.to(`user_${employeeId}`).emit("new_notification",notification);
//       });

//       await Promise.all(unassignPromises);
//     }

//     // Gestion des nouvelles assignations
//     if (newAssignedEmployees.length > 0) {
//       const sender = await User.findById(req.user._id).select("name");
      
//       const assignPromises = newAssignedEmployees.map(async (employeeId) => {
//         const notification = new Notification({
//           recipient: employeeId,
//           sender: req.user._id,
//           project: project._id,
//           message: `Vous avez été assigné au projet "${project.name}" par l'administrateur ${sender.name}`,
//           type: "project_assigned",
//         });
//         await notification.save();

//         io.to(`user_${employeeId}`).emit("project_assigned", {
//           project: newProject,
//           notification
//         });
//          io.to(`user_${employeeId}`).emit("new_notification",notification);

//       });

//       await Promise.all(assignPromises);
//     }



//     const existingAssignedEmployees = project.assignedEmployees
//   .map(id => id.toString())
//   .filter(id => !newAssignedEmployees.includes(id));
    
//      // Émettre des notifications pour les employés assignés
//     if (existingAssignedEmployees !== undefined) {
//      const sender = await User.findById(req.user._id).select("name");
//       const notificationPromises = existingAssignedEmployees.map(
//          async (employeeId) => {
//            // Ne pas notifier les employés qui viennent d'être désassignés
//            if (!removedEmployees.includes(employeeId.toString())) {
//              const notification = new Notification({
//                recipient: employeeId,
//                sender: req.user._id,
//                project: project._id,
//                message: `Le projet "${project.name}" a été mis à jour par "${sender.name}"`,
//                type: "project_updated",
//              });
//              await notification.save();
//              io.to(`user_${employeeId}`).emit("new_notification", notification);
             
//            }
//          }
//        );

//        await Promise.all(notificationPromises);
//      }


//        if (newAssignedEmployees.length>0) {
//      const sender = await User.findById(req.user._id).select("name");
//       const notificationP = existingAssignedEmployees.map(
//          async (employeeId) => {
//            // Ne pas notifier les employés qui viennent d'être désassignés
//            if (!removedEmployees.includes(employeeId.toString())) {
//              const notification = new Notification({
//                recipient: employeeId,
//                sender: req.user._id,
//                project: project._id,
//                message: `"${sender.name}"a ajouté quelque membre(s) au projet "${project.name}" `,
//                type: "project_updated",
//              });
//              await notification.save();
//              io.to(`user_${employeeId}`).emit("new_notification", notification);
             
//            }
//          }
//        );

//        await Promise.all(notificationP);
//      }



//      if (removedEmployees.length>0) {
//      const sender = await User.findById(req.user._id).select("name");
//       const notificationL = existingAssignedEmployees.map(
//          async (employeeId) => {
//            // Ne pas notifier les employés qui viennent d'être désassignés
//            if (!removedEmployees.includes(employeeId.toString())) {
//              const notification = new Notification({
//                recipient: employeeId,
//                sender: req.user._id,
//                project: project._id,
//                message: `"${sender.name}"a retiré qluelque membre(s) de  projet "${project.name}" `,
//                type: "project_updated",
//              });
//              await notification.save();
//              io.to(`user_${employeeId}`).emit("new_notification", notification);
             
//            }
//          }
//        );

//        await Promise.all(notificationL);
//      }


//     // Envoyer les mises à jour générales
//     const allRecipients = [req.user._id, ...project.assignedEmployees];
//     allRecipients.forEach((userId) => {
//       io.to(`user_${userId}`).emit("project_updated", newProject);
        
//     });

//     res.json({
//       success: true,
//       data: newProject,
//     });
//   } catch (error) {
//     console.error("Error updating project:", error);
//     if (req.file) {
//       fs.unlinkSync(req.file.path);
//       if (req.file.thumbnail) {
//         fs.unlinkSync(path.join("public", req.file.thumbnail));
//       }
//     }
//     res.status(500).json({
//       success: false,
//       message: "Erreur serveur lors de la mise à jour",
//       error: error.message,
//     });
//   }
// };

exports.deleteProject = async (req, res) => {
  try {
    const { id } = req.params;

    // Trouver le projet pour obtenir les chemins des images
    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Projet non trouvé",
      });
    }

    // Émettre l'événement avant la suppression
    const io = req.app.get("io");
    io.to(`user_${req.user._id}`).emit("project_deleted", {
      _id: project._id,
      name: project.name,
    });
    // Créer des notifications avant de supprimer
    if (project.assignedEmployees.length > 0) {
      const io = req.app.get("io");
      const sender = await User.findById(req.user._id).select("name");
      const notificationPromises = project.assignedEmployees.map(
        async (employeeId) => {
          const notification = new Notification({
            recipient: employeeId,
            sender: req.user._id,
            project: project._id,
            message: `Le projet "${project.name}" a été supprimé par "${sender.name}" `,
            type: "project_deleted",
          });
          await notification.save();

          io.to(`user_${employeeId}`).emit("new_notification", notification);
          io.to(`user_${employeeId}`).emit("project_deleted", {
            _id: project._id,
            name: project.name,
          });
        }
      );

      await Promise.all(notificationPromises); //attend que les 3 notifications soient souvegardes dans la base pour continuer et Attend que toutes soient résolues (await)
    }
    // Supprimer les tâches associées
    await Task.deleteMany({ project: id });
    const oldLogo = project.logo ? path.join("public", project.logo) : null;
    // Supprimer les images du projet
    if (project.logo) {
      if (fs.existsSync(oldLogo)) fs.unlinkSync(oldLogo);
    }

    // Supprimer le projet
    await Project.findByIdAndDelete(id);

    res.json({
      success: true,
      message: "Projet et tâches associées supprimés avec succès",
    });
  } catch (error) {
    console.error("Error deleting project:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la suppression",
      error: error.message,
    });
  }
};
