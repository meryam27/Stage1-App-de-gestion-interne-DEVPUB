import React, { useState, useRef } from "react";

import {
  FiX,
  FiUpload,
  FiUser,
  FiMail,
  FiKey,
  FiBriefcase,
  FiCreditCard,
  FiAlertCircle
} from "react-icons/fi";


import "./AddEmployeModal.css";

const AddEmployeModal = ({ onClose, onSubmit }) => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    position: "",
    cin: "",
    profilePhoto: null,
    role: "employee", // Default role
  });
  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef(null);


  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    
    // Effacer l'erreur du champ lorsqu'on commence à modifier
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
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

    
    // Effacer l'erreur de photo si elle existe
    if (errors.profilePhoto) {
      setErrors(prev => ({
        ...prev,
        profilePhoto: ''
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrors({});
    
    try {
      await onSubmit(formData);
      // Si réussite, le parent devrait fermer le modal
    } catch (error) {
      // Gestion des erreurs venant du serveur
      if (error.response && error.response.data) {
        const serverErrors = error.response.data;
        
        // Si le serveur renvoie un message d'erreur général
        if (serverErrors.message) {
          setErrors(prev => ({ ...prev, general: serverErrors.message }));
        } 
        // Si le serveur renvoie des erreurs de validation par champ
        else if (serverErrors.errors) {
          setErrors(serverErrors.errors);
        }
        // Pour les autres formats d'erreur
        else {
          setErrors(prev => ({ ...prev, general: "Une erreur s'est produite" }));
        }
      } else {
        setErrors(prev => ({ ...prev, general: "Erreur de connexion au serveur" }));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current.click();
  };

  return (
    <div className="add-employee-modal-overlay">
      <div className="add-employee-modal">
        <div className="modal-header">
          <h2 style={{ fontSize: "2 rem" }}>Ajouter un nouvel employé</h2>
          <button className="close-btn" onClick={onClose}>
            <FiX />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="add-employee-form">
          {/* Message d'erreur général */}
          {errors.general && (
            <div className="error-message general-error">
              <FiAlertCircle className="error-icon" />
              {errors.general}
            </div>
          )}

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
              style={{ fontSize: "1.2rem" }}
            >
              <FiUpload className="upload-icon" />
              {preview ? "Changer la photo" : "Ajouter une photo"}
            </button>
            {errors.profilePhoto && (
              <div className="error-message field-error">
                <FiAlertCircle className="error-icon" />
                {errors.profilePhoto}
              </div>
            )}
          </div>

          <div className="form-group">
            <FiUser className="input-icon" />
            <input
              type="text"
              name="name"
              placeholder="Nom complet"
              value={formData.name}
              onChange={handleChange}
              required
              style={{ paddingLeft: "4rem" }}
              className={errors.name ? "error" : ""}
            />
            {errors.name && (
              <div className="error-message field-error">
                <FiAlertCircle className="error-icon" />
                {errors.name}
              </div>
            )}
          </div>

          <div className="form-group">
            <FiMail className="input-icon" />
            <input
              type="email"
              name="email"
              placeholder="Email"
              value={formData.email}
              onChange={handleChange}
              required
              className={errors.email ? "error" : ""}
            />
            {errors.email && (
              <div className="error-message field-error">
                <FiAlertCircle className="error-icon" />
                {errors.email}
              </div>
            )}
          </div>

          <div className="form-group">
            <FiKey className="input-icon" />
            <input
              type="password"
              name="password"
              placeholder="Mot de passe"
              value={formData.password}
              onChange={handleChange}
              required
              minLength="6"
              className={errors.password ? "error" : ""}
            />
            {errors.password && (
              <div className="error-message field-error">
                <FiAlertCircle className="error-icon" />
                {errors.password}
              </div>
            )}
          </div>
          
          <div className="form-group">
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              required
              className={errors.role ? "error" : ""}
            >
              <option value="employee">Employee</option>
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
            </select>
            {errors.role && (
              <div className="error-message field-error">
                <FiAlertCircle className="error-icon" />
                {errors.role}
              </div>
            )}
          </div>

          <div className="form-group">
            <FiBriefcase className="input-icon" />
            <input
              type="text"
              name="position"
              placeholder="Poste"
              value={formData.position}
              onChange={handleChange}
              required
              style={{ paddingLeft: "4rem" }}
              className={errors.position ? "error" : ""}
            />
            {errors.position && (
              <div className="error-message field-error">
                <FiAlertCircle className="error-icon" />
                {errors.position}
              </div>
            )}
          </div>

          <div className="form-group">
            <FiCreditCard className="input-icon" />
            <input
              type="text"
              name="cin"
              placeholder="CIN"
              value={formData.cin}
              onChange={handleChange}
              required
              style={{ paddingLeft: "4rem" }}
              className={errors.cin ? "error" : ""}
            />
            {errors.cin && (
              <div className="error-message field-error">
                <FiAlertCircle className="error-icon" />
                {errors.cin}
              </div>
            )}
          </div>

          <div className="form-actions">
            <button type="button" className="cancel-btn" onClick={onClose} disabled={isSubmitting}>
              Annuler
            </button>
            <button type="submit" className="submit-btn" disabled={isSubmitting}>
              {isSubmitting ? "Ajout en cours..." : "Ajouter l'employé"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddEmployeModal;