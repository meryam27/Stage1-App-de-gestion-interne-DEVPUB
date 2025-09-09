import React, { useEffect, useRef } from 'react';
import './Modern404.css';

const Modern404 = () => {
  const containerRef = useRef(null);
  const textRef = useRef(null);

  useEffect(() => {
    // Animation d'entrée fluide
    const container = containerRef.current;
    const text = textRef.current;
    
    if (container && text) {
      container.style.opacity = '1';
      text.style.transform = 'translateY(0)';
    }
  }, []);

  return (
    <div className="error-container" ref={containerRef}>
      <div className="error-content" ref={textRef}>
        <div className="error-animation">
          <div className="orbit">
            <div className="planet"></div>
            <div className="moon"></div>
            <div className="satellite"></div>
          </div>
          <div className="floating-astronaut">👨‍🚀</div>
        </div>
        
        <h1 className="error-title">
          <span className="digit">4</span>
          <span className="digit">0</span>
          <span className="digit">4</span>
        </h1>
        
        <h2 className="error-subtitle">Oups! Page perdue dans l'espace</h2>
        
        <p className="error-message">
          Il semble que la page que vous cherchez ait été déplacée, supprimée ou peut-être qu'elle n'a jamais existé !
        </p>
        
        <div className="error-actions">
          <button 
            className="home-button"
            onClick={() => window.location.href = '/'}
          >
            <span className="button-icon">⌂</span>
            Retour à l'accueil
          </button>
          
          <button 
            className="contact-button"
            onClick={() => window.location.href = '/contact'}
          >
            <span className="button-icon">✉</span>
            Nous contacter
          </button>
        </div>
      </div>
      
      <div className="stars"></div>
      <div className="twinkling"></div>
    </div>
  );
};

export default Modern404;