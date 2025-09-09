import React from "react";
import { useState, useEffect } from "react";
import axios from "axios";
import ProjectCard from "../../components/admin/ProjectCard";
import "../../index.css";
import "../../components/admin/EmployeCard.css";
import { FiSearch } from "react-icons/fi";
import { getSocket } from '../../utils/socket';
import { toast } from 'react-toastify';
import ProjectModal from "../../components/admin/ProjectModel";

const ManagerProjectsPage = () => {
  const [projects, setProjects] = useState([]);
  const [filteredProjects, setFilteredProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOption, setSortOption] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [selectedProject, setSelectedProject] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const BASE_URL=import.meta.env.VITE_API_URL;

  useEffect(() => {
    const token = localStorage.getItem("token");
    
     const user = JSON.parse(localStorage.getItem('user'));
      const userId = user?._id;
     const socket = getSocket(token, userId);

    

    // Gestionnaires d'événements
    const handleProjectCreated = (newProject) => {
      setProjects(prev => [...prev, newProject]);
      toast.success(`Nouveau projet "${newProject.name}" créé`);
    };

    const handleProjectUpdated = (updatedProject) => {
      setProjects(prev => 
        prev.map(proj => 
          proj._id === updatedProject._id ? updatedProject : proj
        )
      );
      toast.success(`Projet "${updatedProject.name}" mis à jour`);
    };

    const handleProjectDeleted = (deletedProject) => {
      setProjects(prev => prev.filter(proj => proj._id !== deletedProject._id));
      toast.success(`Projet "${deletedProject.name}" supprimé`);
    };

    const handleNotification = (notification) => {
      toast.info(notification.message);
    };

    // Écouteurs d'événements
    socket.on('project_created', handleProjectCreated);
    socket.on('project_updated', handleProjectUpdated);
    socket.on('project_deleted', handleProjectDeleted);
    socket.on('new_notification', handleNotification);

    // Chargement initial des projets
    const fetchData = async () => {
      try {
        const res = await axios.get(
          `${BASE_URL}api/admin/projects/cards`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        setProjects(res.data);
        setFilteredProjects(res.data);
        setIsLoading(false);
      } catch (err) {
        console.error("Erreur récupération projets :", err);
        setIsLoading(false);
      }
    };

    fetchData();

    // Nettoyage
    return () => {
      socket.off('project_created', handleProjectCreated);
      socket.off('project_updated', handleProjectUpdated);
      socket.off('project_deleted', handleProjectDeleted);
      socket.off('new_notification', handleNotification);
    };
  }, []);

  useEffect(() => {
    let result = [...projects];

    // Filtrage par statut
    if (filterStatus !== "all") {
      result = result.filter((project) => project.status === filterStatus);
    }

    // Filtrage par priorité
    if (filterPriority !== "all") {
      result = result.filter((project) => project.priority === filterPriority);
    }

    // Filtrage par recherche
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (project) =>
          project.name.toLowerCase().includes(term) ||
          (project.company && project.company.toLowerCase().includes(term)) ||
          (project.city && project.city.toLowerCase().includes(term))
      );
    }

    // Tri
    if (sortOption) {
      switch (sortOption) {
        case "name":
          result.sort((a, b) => a.name.localeCompare(b.name));
          break;
        case "company":
          result.sort((a, b) => a.company?.localeCompare(b.company));
          break;
        case "city":
          result.sort((a, b) => a.city?.localeCompare(b.city));
          break;
        case "status":
          result.sort((a, b) => a.status.localeCompare(b.status));
          break;
        case "priority":
          const priorityOrder = { high: 1, medium: 2, low: 3 };
          result.sort(
            (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
          );
          break;
        default:
          break;
      }
    }

    setFilteredProjects(result);
  }, [projects, searchTerm, sortOption, filterStatus, filterPriority]);

  const handleCardClick = (project) => {
    setSelectedProject(project);
    setIsModalOpen(true);
  };

  if (isLoading) {
    return <div className="projets loading">Chargement des projets...</div>;
  }

  return (
    <div className="projets">
      <div className="header-section">
        <h1 className="projet-page-title">Tous les Projets</h1>
      </div>
      
      <div className="search-filter-container">
        <div className="search-wrapper">
          <FiSearch className="search-icon" />
          <input
            type="text"
            placeholder="Rechercher projets par nom, entreprise ou ville"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
            style={{ fontSize: "1.1rem" }}
          />
        </div>

        <div className="filter-wrapper">
          <div className="custom-select">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="filter-select"
              style={{ fontSize: "1.2rem" }}
            >
              <option value="all">📊 Tous statuts</option>
              <option value="active">🟢 Actif</option>
              <option value="inactive">⚪ Inactif</option>
              <option value="completed">✅ Terminé</option>
            </select>
          </div>

          <div className="custom-select">
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="filter-select"
              style={{ fontSize: "1.2rem" }}
            >
              <option value="all">🎯 Toutes priorités</option>
              <option value="high">🔴 Haute</option>
              <option value="medium">🟡 Moyenne</option>
              <option value="low">🟢 Basse</option>
            </select>
          </div>

          <div className="custom-select">
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="sort-select"
              style={{ fontSize: "1.2rem" }}
            >
              <option value="">🔃 Trier par</option>
              <option value="name">Nom</option>
              <option value="company">Entreprise</option>
              <option value="city">Ville</option>
              <option value="status">Statut</option>
              <option value="priority">Priorité</option>
            </select>
          </div>
        </div>
      </div>

      <div className="project-container">
        {filteredProjects.length > 0 ? (
          filteredProjects.map((project) => (
            <ProjectCard 
              key={project._id} 
              project={project} 
              onDelete={() => {}} // Pas de suppression pour les managers
              //handelEditClick={() => {}} // Pas d'édition pour les managers
              onClick={() => handleCardClick(project)}
            />
          ))
        ) : (
          <p className="no-projects">Aucun projet trouvé.</p>
        )}
      </div>

      {isModalOpen && selectedProject && (
        <ProjectModal 
          project={selectedProject} 
          onClose={() => setIsModalOpen(false)}
          isReadOnly={true} // Mode lecture seule pour les managers
        />
      )}
    </div>
  );
};

export default ManagerProjectsPage;