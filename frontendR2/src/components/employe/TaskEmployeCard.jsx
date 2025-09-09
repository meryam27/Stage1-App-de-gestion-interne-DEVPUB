import React, { useState, useEffect } from "react";
import {
  FaTag,
  FaBatteryThreeQuarters,
  FaMapMarkerAlt,
  FaStar,
  FaRegStar,
} from "react-icons/fa";
import { FiEdit, FiTrash2 } from "react-icons/fi";
import defaultProjectLogo from "../../assets/images/project-default.jpg";
import defaultProfil from "../../assets/images/profil-default.jpeg";
import { MdAccessTime } from "react-icons/md";
import axios from "axios";
import { toast } from "react-toastify";


const TaskEmployeCard = ({ tasks, handelDelete, onEditTask }) => {
  const [localTasks, setLocalTasks] = useState([]);
    const user = JSON.parse(localStorage.getItem('user'));
    const userId = user?._id;
    const API_BASE_URL=import.meta.env.VITE_API_URL;

  useEffect(() => {
    setLocalTasks(tasks);
  }, [tasks]);

  const formatDate = (dateString) => {
    const options = { day: "numeric", month: "short", year: "numeric" };
    return new Date(dateString).toLocaleDateString("fr-FR", options);
  };
  const toggleFavorite = async (taskId) => {
    const updatedTasks = localTasks.map((task) =>
      task._id === taskId ? { ...task, isFavorite: !task.isFavorite } : task
    );
    setLocalTasks(updatedTasks);

    // (Optionnel) Envoie vers le backend
    try {
     const response= await axios.post(
        `${API_BASE_URL}/api/employee/tasks/${taskId}/toggle-favorite`,
        {},

        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );
       if (response.data.isFavorite) {
      toast.success("Tâche ajoutée aux favoris");
    } else {
      toast.info("Tâche retirée des favoris");
    }
      toast
    } catch (error) {
      console.error("Erreur lors de la mise à jour du favori :", error);
    }
  };

  console.log("tasks", tasks);
  const getInterventionIcon = (type) => {
    switch (type) {
      case "on_site":
        return (
          <>
            <FaMapMarkerAlt
              className="intervention-icon"
              title="Sur site"
              size={16}
              style={{ marginRight: "0.4rem" }}
            />
            <span
              className="intervention-on-site"
              title="Sur site"
              style={{ marginRight: "1rem", fontSize: "1.2rem" }}
            >
              sur site
            </span>
          </>
        );
      case "remote":
        return (
          <>
            <span
              className="intervention-remote"
              title="À distance"
              style={{ marginRight: "0.4rem", fontSize: "1.2rem" }}
            >
              🏠
            </span>
            <span
              className="intervention-remote"
              title="à distance"
              style={{
                marginRight: "1rem",
                fontSize: "1.2rem",
                fontWeight: "600",
              }}
            >
              à distance
            </span>
          </>
        );
      default:
        return null;
    }
  };

  const handelDeleteClick = async (id) => {
    if (window.confirm("Voulez-vous vraiment supprimer la tâche ?")) {
      handelDelete(id);
    }
  };

  return (
    <div className="task-cards-container">
      {localTasks.map((task) => (
        <div
          key={task._id}
          className={`task-card ${task.status?.status} priority-${task.project?.priority}`}
        >
          <div className="task-card-header">
            <div className="project-info">
              <img
                src={
                  task.project.logo
                    ? `${API_BASE_URL}/public/${task.project.logo}`
                    : defaultProjectLogo
                }
                alt="logo"
                className="project-logo"
              />
              <div>
                <h3 className="project-name">{task.project?.name}</h3>
                <span className="company-name">{task.project?.company}</span>
              </div>
            </div>

            <div className="task-header-right">
              <button
                type="button"
                style={{
                  cursor: "pointer",
                  border: "none",
                  backgroundColor: "transparent",
                  display: task.assignedTo?._id === userId? "block" : "none", // Seul l'assigné voit le bouton
                }}
                onClick={() => toggleFavorite(task._id)}
              >
                {task.isFavorite ? (
                  <FaStar
                    size={18}
                    style={{ marginRight: "3rem", color: "gold" }}
                  />
                ) : (
                  <FaRegStar
                    size={18}
                    style={{ marginRight: "3rem", color: "gray" }}
                  />
                )}
              </button>

              <div className={`task-priority ${task.project?.priority}`}>
                {task.project?.priority?.toUpperCase()}
              </div>
              {getInterventionIcon(task.intervention)}
            </div>
          </div>

          <div className="task-card-body">
            <div className="task-title-wrapper">
              <h4 className="task-title">{task.title}</h4>
              <div className="tasks-actions">
                <FiEdit
                  className="edit-icon-task"
                  title="Modifier"
                  onClick={() => onEditTask(task)}
                  style={{ zIndex: 1000 }}
                />
                <FiTrash2
                  className="delete-icon-task"
                  title="Supprimer"
                  onClick={() => handelDeleteClick(task._id)}
                  style={{ zIndex: 1000 }}
                />
              </div>
            </div>
            <p className="task-description">{task.description}</p>

            <div className="task-meta">
              <div className="meta-item">
                <span className="meta-icon" style={{ fontSize: "0.9rem" }}>
                  Crée à :
                </span>
                <span>{formatDate(task.createdAt)}</span>
              </div>
              <div className="meta-item">
                <span className="meta-icon" style={{ fontSize: "0.9rem" }}>
                  Mis à jour le :
                </span>
                <span>{formatDate(task.updatedAt)}</span>
              </div>
              <div className="meta-item">
                <FaTag className="meta-icon" />
                <span>{task.type}</span>
              </div>
              <div className="meta-item">
                <FaBatteryThreeQuarters className="meta-icon" />
                <span>{task.progress}%</span>
              </div>
              {task.type === "long" && (
                <div className="meta-item">
                  <MdAccessTime
                    className="meta-icon"
                    style={{ marginRight: "0.2rem" }}
                  />
                  <span>DeadLine : </span>
                  <span>{formatDate(task.deadline)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="task-card-footer">
            {task.assignedTo && (
              <div className="assigned-user">
                {task.assignedTo.profilePhoto ? (
                  <img
                    src={`${API_BASE_URL}/public/${task.assignedTo.profilePhoto}`}
                    alt={task.assignedTo.name}
                    className="user-avatar"
                  />
                ) : (
                  <img
                    src={defaultProfil}
                    alt={task.assignedTo.name}
                    className="user-avatar"
                  />
                )}

                <div>
                  <span className="user-name">{task.assignedTo.name}</span>
                  <span className="user-position">
                    {task.assignedTo.position}
                  </span>
                </div>
              </div>
            )}
            <div>
              <span
                style={{
                  fontSize: "1.4rem",
                  fontWeight: "500",
                  marginRight: "1.2rem",
                }}
              >
                Crée par :{" "}
              </span>
              <span
                style={{
                  fontSize: "1.2rem",
                  fontWeight: "300",
                  marginRight: "1.2rem",
                }}
              >
                {task.createdBy.name || "nom du créateur "}
              </span>
            </div>
            <div className={`task-status ${task.status}`}>
              {task.status?.toUpperCase()}
            </div>
          </div>

          <div
            className="task-progress-bar"
            style={{ width: `${task.project?.progression || 0}%` }}
          ></div>
        </div>
      ))}
    </div>
  );
};

export default TaskEmployeCard;
