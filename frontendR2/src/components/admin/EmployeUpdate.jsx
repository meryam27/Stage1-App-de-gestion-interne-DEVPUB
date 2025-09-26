import React, { useState, useRef, useEffect } from "react";
import {
  FiX, FiUpload, FiUser, FiMail, FiKey, FiBriefcase, FiCreditCard, FiFolder,
  FiUsers, FiFlag, FiHome
} from "react-icons/fi";
import axios from "axios";
import "./EmployeUpdate.css";

const EmployeUpdate = ({ employe, onClose, onUpdate }) => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    position: "",
    cin: "",
    profilePhoto: null,
    role: "employee",
    removePhoto: "false",
    assignedProjectsIds: []
  });
  const [preview, setPreview] = useState(null);
  const fileInputRef = useRef(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [resetPasswordMessage, setResetPasswordMessage] = useState("");
  const [resetPasswordError, setResetPasswordError] = useState("");
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [allProjects, setAllProjects] = useState([]);
  const [selectedProjects, setSelectedProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const token = localStorage.getItem("token");
  const API_BASE_URL = import.meta.env.VITE_API_URL;

  useEffect(() => {
    if (employe) {
      setFormData({
        name: employe.name || "",
        email: employe.email || "",
        position: employe.position || "",
        cin: employe.cin || "",
        role: employe.role || "employee",
        profilePhoto: employe.profilePhoto || null,
        profilePhotoPath: employe.profilePhoto || "",
        removePhoto: "false",
        assignedProjectsIds: []
      });
      
      if (employe.profilePhoto) {
        setPreview(employe.profilePhoto);
      }
      
      // Charger les projets assignés à cet employé
      fetchEmployeeProjects();
    }
  }, [employe]);

  // Charger les projets assignés à cet employé via l'API existante
  const fetchEmployeeProjects = async () => {
    try {
      // Utilisez votre endpoint existant qui récupère les projets via le modèle Project
      const response = await axios.get(
        `${API_BASE_URL}/api/admin/employees/detailse/${employe._id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      if (response.data && response.data.projects) {
        const projectIds = response.data.projects.map(p => p._id);
        setSelectedProjects(projectIds);
      }
    } catch (error) {
      console.error("Erreur lors du chargement des projets de l'employé:", error);
    }
  };

  // Charger tous les projets
  const fetchAllProjects = async () => {
    setLoadingProjects(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/api/projects`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAllProjects(response.data.data || response.data || []);
    } catch (error) {
      console.error("Erreur lors du chargement des projets:", error);
      // Fallback: essayez une autre route
      try {
        const response = await axios.get(`${API_BASE_URL}/api/admin/employees/projects`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAllProjects(response.data.data || response.data || []);
      } catch (fallbackError) {
        console.error("Erreur avec la route de fallback:", fallbackError);
      }
    } finally {
      setLoadingProjects(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData((prev) => ({
        ...prev,
        profilePhoto: file,
      }));

      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // S'assurer que assignedProjectsIds est un tableau
  const projectsIds = Array.isArray(selectedProjects) 
    ? selectedProjects 
    : selectedProjects.split(',').map(id => id.trim()).filter(id => id);
    const dataToSend = {
      ...formData,
      removePhoto: removePhoto ? "true" : "false",
      assignedProjectsIds: selectedProjects
    };
    onUpdate(employe._id, dataToSend);
  };

  const triggerFileInput = () => {
    fileInputRef.current.click();
  };

  const handleRemovePhoto = () => {
    setPreview(null);
    setRemovePhoto(true);
    setFormData((prev) => ({
      ...prev,
      profilePhoto: null,
      removePhoto: "true",
    }));
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.put(
        `${API_BASE_URL}/api/admin/employees/resetPassword/${employe._id}`,
        { newPassword },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setResetPasswordMessage("Mot de passe réinitialisé avec succès");
      setResetPasswordError("");
      setNewPassword("");
      setTimeout(() => {
        setShowResetPassword(false);
        setResetPasswordMessage("");
      }, 2000);
    } catch (error) {
      setResetPasswordError(
        error.response?.data?.message || "Erreur lors de la réinitialisation"
      );
      setResetPasswordMessage("");
    }
  };

  // Gestion des projets
  const openProjectsModal = () => {
    setShowProjectsModal(true);
    fetchAllProjects();
  };

  const closeProjectsModal = () => {
    setShowProjectsModal(false);
  };

  const toggleProjectSelection = (projectId) => {
    setSelectedProjects(prev => {
      if (prev.includes(projectId)) {
        return prev.filter(id => id !== projectId);
      } else {
        return [...prev, projectId];
      }
    });
  };

  const selectAllProjects = () => {
    setSelectedProjects(allProjects.map(project => project._id));
  };

  const deselectAllProjects = () => {
    setSelectedProjects([]);
  };

  const isProjectSelected = (projectId) => {
    return selectedProjects.includes(projectId);
  };

  // Filtrer les projets selon la recherche
  const filteredProjects = allProjects.filter(project =>
    project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    project.company.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!employe) return null;

  return (
    <div className="update-employee-modal-overlay">
      <div className="update-employee-modal">
        <div className="modal-header">
          <h2>Modifier l'employé</h2>
          <button className="close-btn" onClick={onClose}>
            <FiX />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="update-employee-form">
          <div className="photo-upload-section">
            <div
              className="photo-preview"
              onClick={triggerFileInput}
              style={{ backgroundImage: preview ? `url(${preview})` : "none" }}
            >
              {!preview && <FiUser className="default-photo-icon" />}
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              style={{ display: "none" }}
            />
            <button
              type="button"
              className="upload-btn"
              onClick={triggerFileInput}
            >
              <FiUpload className="upload-icon" />
              {preview ? "Changer la photo" : "Ajouter une photo"}
            </button>

            {preview && (
              <button
                type="button"
                className="remove-photo-btn"
                onClick={handleRemovePhoto}
              >
                Supprimer la photo
              </button>
            )}
          </div>

          {/* REMPLACEMENT DES CHAMPS AVEC ICÔNES PAR DES CHAMPS AVEC LABELS */}
          <div className="form-group">
            <label className="form-label">Nom complet</label>
            <input
              type="text"
              name="name"
              placeholder="Nom complet"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              type="email"
              name="email"
              placeholder="Email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Rôle</label>
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              required
            >
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Poste</label>
            <input
              type="text"
              name="position"
              placeholder="Poste"
              value={formData.position}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">CIN</label>
            <input
              type="text"
              name="cin"
              placeholder="CIN"
              value={formData.cin}
              onChange={handleChange}
              required
            />
          </div>

          {/* Section Assignation des Projets */}
          <div className="projects-assignment-section">
            <button
              type="button"
              className="assign-projects-btn"
              onClick={openProjectsModal}
            >
              <FiFolder className="projects-icon" />
              Assigner des projets ({selectedProjects.length})
            </button>
            {selectedProjects.length > 0 && (
              <div className="selected-projects-info">
                <small>{selectedProjects.length} projet(s) sélectionné(s)</small>
              </div>
            )}
          </div>

          <div className="reset-password-section">
            <button
              type="button"
              className="reset-password-btn"
              onClick={() => setShowResetPassword(!showResetPassword)}
            >
              <FiKey className="reset-icon" />
              {showResetPassword ? "Masquer" : "Réinitialiser le mot de passe"}
            </button>

            {showResetPassword && (
              <div className="reset-password-form">
                <div className="form-group">
                  <label className="form-label">Nouveau mot de passe</label>
                  <input
                    type="password"
                    placeholder="Nouveau mot de passe"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <button
                  type="button"
                  className="submit-reset-btn"
                  onClick={handleResetPassword}
                >
                  Confirmer la réinitialisation
                </button>
                {resetPasswordMessage && (
                  <p className="reset-success">{resetPasswordMessage}</p>
                )}
                {resetPasswordError && (
                  <p className="reset-error">{resetPasswordError}</p>
                )}
              </div>
            )}
          </div>

          <div className="form-actions">
            <button type="button" className="cancel-btn" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="submit-btn">
              Enregistrer les modifications
            </button>
          </div>
        </form>

        {/* Modal pour l'assignation des projets */}
        {showProjectsModal && (
          <div className="projects-modal-overlay">
            <div className="projects-modal">
              <div className="modal-header">
                <h3>Assigner des projets à {employe.name}</h3>
                <button className="close-btn" onClick={closeProjectsModal}>
                  <FiX />
                </button>
              </div>
              
              <div className="projects-modal-content">
                <div className="search-section">
                  <input
                    type="text"
                    placeholder="Rechercher un projet par nom ou entreprise..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                  />
                </div>

                <div className="projects-actions">
                  <button 
                    type="button" 
                    className="select-all-btn"
                    onClick={selectAllProjects}
                  >
                    Tout sélectionner
                  </button>
                  <button 
                    type="button" 
                    className="deselect-all-btn"
                    onClick={deselectAllProjects}
                  >
                    Tout désélectionner
                  </button>
                </div>

                <div className="projects-list">
                  {loadingProjects ? (
                    <div className="loading-projects">
                      <p>Chargement des projets...</p>
                    </div>
                  ) : filteredProjects.length === 0 ? (
                    <div className="no-projects">
                      <p>Aucun projet trouvé</p>
                    </div>
                  ) : (
                    filteredProjects.map(project => (
                      <div key={project._id} className="project-checkbox-item">
                        <label className="project-label">
                          <input
                            type="checkbox"
                            checked={isProjectSelected(project._id)}
                            onChange={() => toggleProjectSelection(project._id)}
                            className="project-checkbox"
                          />
                          <div className="project-info">
                            <div className="project-header">
                              <strong className="project-name">{project.name}</strong>
                              <span className={`project-status ${project.status}`}>
                                {project.status}
                              </span>
                            </div>
                            <div className="project-details">
                              <span className="project-company">
                                <FiHome /> {project.company}
                              </span>
                              <span className="project-priority">
                                <FiFlag /> Priorité: {project.priority}
                              </span>
                              <span className="project-members">
                                <FiUsers /> {project.assignedEmployees?.length || 0} membre(s)
                              </span>
                            </div>
                            {isProjectSelected(project._id) && (
                              <div className="project-selected-indicator">
                                ✓ Déjà assigné
                              </div>
                            )}
                          </div>
                        </label>
                      </div>
                    ))
                  )}
                </div>

                <div className="selected-count">
                  {selectedProjects.length} projet(s) sélectionné(s)
                </div>

                <div className="modal-actions">
                  <button 
                    type="button" 
                    className="cancel-btn"
                    onClick={closeProjectsModal}
                  >
                    Annuler
                  </button>
                  <button 
                    type="button" 
                    className="submit-btn"
                    onClick={closeProjectsModal}
                  >
                    Confirmer la sélection
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmployeUpdate;