import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Profil.css";
import defaultPhoto from "../../assets/images/profil-default.jpeg";
import axios from "axios";
import { getSocket } from "../../utils/socket";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { FaEye, FaEyeSlash } from "react-icons/fa";

const Profil = () => {
  const [profil, setProfil] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const API_BASE_URL=import.meta.env.VITE_API_URL;


  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    const fetchProfile = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/profile`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        setProfil(res.data.data);
        setIsLoading(false);
      } catch (err) {
        console.log("erreur ", err);
        toast.error("Erreur lors du chargement du profil");
        navigate("/login");
      }
    };

    fetchProfile();

    const user = JSON.parse(localStorage.getItem("user"));
    const userId = user?._id;
    const socket = getSocket(token, userId);

    socket.on("employee_updated", (updatedProfile) => {
      setProfil(updatedProfile);
      toast.info("Votre profil a été mis à jour");
    });

    return () => {
      socket.off("employee_updated");
    };
  }, [navigate]);

  const handlePasswordChange = async () => {
    if (newPassword !== confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas");
      return;
    }

    try {
      const token = localStorage.getItem("token");

      await axios.put(
        `${API_BASE_URL}/api/admin/employees/resetPassword/${profil._id}`,
        { newPassword },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast.success("Mot de passe mis à jour avec succès !");
      setShowPasswordForm(false);
      setNewPassword("");
      setConfirmPassword("");
      setShowNewPass(false);
      setShowConfirmPass(false);
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de la mise à jour du mot de passe");
    }
  };

  if (isLoading || !profil) {
    return <div className="loading">Chargement...</div>;
  }

  return (
    <div className="profil-container">
      <div className="background"></div>

      <div className="profil-card" style={{ zIndex: "1" }}>
        <div className="profil-top">
          <img
            className="profil-photo"
            src={profil.profilePhoto ? profil.profilePhoto : defaultPhoto}
            alt="Profil"
          />
          <h1 className="profil-name">{profil.name}</h1>
          <p className="profil-position">{profil.position}</p>
        </div>

        <div className="profil-details">
          <p>
            <strong>Nom :</strong> {profil.name}
          </p>
          <p>
            <strong>Rôle :</strong> {profil.role}
          </p>
          <p>
            <strong>Position :</strong> {profil.position}
          </p>
          <p>
            <strong>Email :</strong> {profil.email}
          </p>
          <p>
            <strong>CIN :</strong> {profil.cin}
          </p>
        </div>

        {!showPasswordForm ? (
          <button
            type="button"
            onClick={() => setShowPasswordForm(true)}
            className="reset-password-btn"
          >
            Réinitialiser mon mot de passe
          </button>
        ) : (
          <div className="password-form">
            {/* Nouveau mot de passe */}
            <div className="input-wrapper">
              <input
                type={showNewPass ? "text" : "password"}
                placeholder="Nouveau mot de passe"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <span
                className="eye-icon"
                onClick={() => setShowNewPass(!showNewPass)}
              >
                {showNewPass ? <FaEyeSlash /> : <FaEye />}
              </span>
            </div>

            {/* Confirmer mot de passe */}
            <div className="input-wrapper">
              <input
                type={showConfirmPass ? "text" : "password"}
                placeholder="Confirmer le mot de passe"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <span
                className="eye-icon"
                onClick={() => setShowConfirmPass(!showConfirmPass)}
              >
                {showConfirmPass ? <FaEyeSlash /> : <FaEye />}
              </span>
            </div>

            <button onClick={handlePasswordChange}>Valider</button>
            <button onClick={() => setShowPasswordForm(false)}>Annuler</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Profil;
