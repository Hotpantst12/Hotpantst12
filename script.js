// Hotpantst12 - Menú Interactivo: Cumpleaños & Flores Amarillas

let currentView = 'menu';
let currentSlide = 1;
const totalSlides = 7;

window.addEventListener('DOMContentLoaded', () => {
  // Inicializar estado y animaciones
  setTimeout(() => {
    document.body.classList.remove("container");
  }, 200);

  // Inicializar cielo cósmico (estrellas y luciérnagas)
  initNightSky();

  // Inicializar navegación del menú
  initNavigation();

  // Inicializar álbum collage de fotos de cumpleaños
  initPhotoCollage();

  // Inicializar partículas táctiles contextuales
  initTouchInteractiveParticles();
});

/**
 * Control de navegación entre el Menú y las Escenas
 */
function initNavigation() {
  const btnBirthday = document.getElementById('btn-option-birthday');
  const btnYellow = document.getElementById('btn-option-yellow');
  const btnBack = document.getElementById('btn-back-menu');

  if (btnBirthday) {
    btnBirthday.addEventListener('click', (e) => {
      e.stopPropagation();
      switchView('birthday');
    });
  }

  if (btnYellow) {
    btnYellow.addEventListener('click', (e) => {
      e.stopPropagation();
      switchView('yellow');
    });
  }

  if (btnBack) {
    btnBack.addEventListener('click', (e) => {
      e.stopPropagation();
      switchView('menu');
    });
  }
  const btnPetPlay = document.getElementById('btn-option-petplay');
  if (btnPetPlay) {
    btnPetPlay.addEventListener('click', (e) => {
      e.stopPropagation();
      window.location.href = './petplay.html';
    });
  }
}

/**
 * Cambia la vista activa de forma fluida
 * @param {'menu' | 'birthday' | 'yellow'} targetView 
 */
function switchView(targetView) {
  const views = {
    menu: document.getElementById('view-menu'),
    birthday: document.getElementById('view-birthday'),
    yellow: document.getElementById('view-yellow-flowers')
  };

  const backBtn = document.getElementById('btn-back-menu');

  // Ocultar todas las vistas
  Object.values(views).forEach(v => {
    if (v) v.classList.remove('active');
  });

  if (targetView === 'menu') {
    currentView = 'menu';
    document.body.classList.remove('in-subview');
    if (views.menu) views.menu.classList.add('active');
    if (backBtn) backBtn.classList.remove('visible');
  } else if (targetView === 'birthday') {
    currentView = 'birthday';
    document.body.classList.add('in-subview');
    if (views.birthday) views.birthday.classList.add('active');
    if (backBtn) backBtn.classList.add('visible');

    // Efecto de bienvenida con lluvia de destellos y flores
    triggerCelebrationBurst(window.innerWidth / 2, window.innerHeight * 0.35);
  } else if (targetView === 'yellow') {
    currentView = 'yellow';
    document.body.classList.add('in-subview');
    if (views.yellow) views.yellow.classList.add('active');
    if (backBtn) backBtn.classList.add('visible');

    // Destellos dorados y girasoles al entrar
    triggerSunflowerBurst(window.innerWidth / 2, window.innerHeight * 0.5);
  }
}

/**
 * Álbum de fotos interactivo (Collage foto por foto)
 */
function initPhotoCollage() {
  const btnPrev = document.getElementById('collage-prev');
  const btnNext = document.getElementById('collage-next');
  const dots = document.querySelectorAll('.collage-dots .dot');
  const slides = document.querySelectorAll('.collage-slide');
  const counter = document.getElementById('collage-counter');
  const card = document.getElementById('collage-card');
  const messages = document.querySelectorAll('.photo-message');

  // Rellenar el marco con una versión difuminada de la misma foto, conservando
  // la imagen principal completa y sin bandas negras.
  document.querySelectorAll('.photo-frame').forEach(frame => {
    const img = frame.querySelector('.collage-img');
    if (img) {
      frame.style.setProperty('--photo-background', `url("${img.getAttribute('src')}")`);
    }
  });

  // Cargar mensajes guardados del usuario en localStorage
  messages.forEach(msg => {
    const id = msg.dataset.id;
    const saved = localStorage.getItem(`hp_birthday_msg_${id}`);
    if (saved && saved.trim() !== '') {
      msg.textContent = saved;
    }

    // Guardar cambios mientras el usuario escribe
    msg.addEventListener('input', () => {
      localStorage.setItem(`hp_birthday_msg_${id}`, msg.textContent);
    });
  });

  function goToSlide(index) {
    if (index < 1) index = 1;
    if (index > totalSlides) index = totalSlides;

    currentSlide = index;

    // Actualizar diapositivas
    slides.forEach(slide => {
      slide.classList.remove('active');
      if (parseInt(slide.dataset.slide, 10) === currentSlide) {
        slide.classList.add('active');
      }
    });

    // Actualizar puntos
    dots.forEach(dot => {
      dot.classList.remove('active');
      if (parseInt(dot.dataset.index, 10) === currentSlide) {
        dot.classList.add('active');
      }
    });

    // Actualizar contador
    if (counter) {
      counter.textContent = `Recuerdo ${currentSlide} de ${totalSlides}`;
    }

    // Actualizar estado del botón anterior
    if (btnPrev) {
      btnPrev.disabled = (currentSlide === 1);
    }

    // Actualizar texto del botón siguiente
    if (btnNext) {
      const navLabel = btnNext.querySelector('.nav-label');
      if (currentSlide === totalSlides) {
        if (navLabel) navLabel.textContent = 'Celebrar ✨';
      } else {
        if (navLabel) navLabel.textContent = 'Siguiente';
      }
    }
  }

  if (btnPrev) {
    btnPrev.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentSlide > 1) {
        goToSlide(currentSlide - 1);
      }
    });
  }

  if (btnNext) {
    btnNext.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentSlide < totalSlides) {
        goToSlide(currentSlide + 1);
      } else {
        // En la última foto, estallar celebración de cumpleaños y volver a la 1
        triggerCelebrationBurst(window.innerWidth / 2, window.innerHeight * 0.45);
        goToSlide(1);
      }
    });
  }

  // Clic en los puntos indicadores
  dots.forEach(dot => {
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = parseInt(dot.dataset.index, 10);
      goToSlide(idx);
    });
  });

  // Soporte para gestos táctiles de deslizamiento (Swipe) en teléfonos
  if (card) {
    let touchStartX = 0;
    let touchEndX = 0;

    card.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    card.addEventListener('touchend', (e) => {
      touchEndX = e.changedTouches[0].screenX;
      handleSwipe();
    }, { passive: true });

    function handleSwipe() {
      const diff = touchEndX - touchStartX;
      if (Math.abs(diff) > 40) {
        if (diff < 0 && currentSlide < totalSlides) {
          // Deslizar izquierda -> siguiente
          goToSlide(currentSlide + 1);
        } else if (diff > 0 && currentSlide > 1) {
          // Deslizar derecha -> anterior
          goToSlide(currentSlide - 1);
        }
      }
    }
  }

  // Navegación con flechas del teclado
  window.addEventListener('keydown', (e) => {
    if (currentView === 'birthday') {
      if (e.key === 'ArrowRight' && currentSlide < totalSlides) {
        goToSlide(currentSlide + 1);
      } else if (e.key === 'ArrowLeft' && currentSlide > 1) {
        goToSlide(currentSlide - 1);
      }
    }
  });

  // Inicializar en la diapositiva 1
  goToSlide(1);
}

/**
 * Lluvia festiva al celebrar cumpleaños (con claveles, orquídeas y destellos)
 */
function triggerCelebrationBurst(x, y) {
  const items = ['🌸', '🌺', '💜', '✨', '💖', '⭐', '🎉', '🎈', '💕'];
  const count = 18;

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'touch-particle';
    p.textContent = items[Math.floor(Math.random() * items.length)];

    const size = Math.random() * 16 + 18;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * 180 + 60;
    const vx = Math.cos(angle) * dist;
    const vy = Math.sin(angle) * dist - 80;
    const rot = (Math.random() - 0.5) * 90;

    p.style.fontSize = `${size}px`;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.setProperty('--vx', `${vx}px`);
    p.style.setProperty('--vy', `${vy}px`);
    p.style.setProperty('--rot', `${rot}deg`);

    document.body.appendChild(p);
    p.addEventListener('animationend', () => p.remove());
  }
}

/**
 * Destellos dorados y girasoles
 */
function triggerSunflowerBurst(x, y) {
  const items = ['🌻', '💛', '✨', '🌼', '💫'];
  const count = 14;

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'touch-particle';
    p.textContent = items[Math.floor(Math.random() * items.length)];

    const size = Math.random() * 14 + 18;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * 150 + 50;
    const vx = Math.cos(angle) * dist;
    const vy = Math.sin(angle) * dist - 60;
    const rot = (Math.random() - 0.5) * 80;

    p.style.fontSize = `${size}px`;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.setProperty('--vx', `${vx}px`);
    p.style.setProperty('--vy', `${vy}px`);
    p.style.setProperty('--rot', `${rot}deg`);

    document.body.appendChild(p);
    p.addEventListener('animationend', () => p.remove());
  }
}

/**
 * Crea estrellas titilantes y luciérnagas doradas en el cielo nocturno
 */
function initNightSky() {
  const starsContainer = document.querySelector('.stars-container');
  const firefliesContainer = document.querySelector('.fireflies-container');

  if (starsContainer) {
    const starCount = window.innerWidth < 768 ? 45 : 85;
    for (let i = 0; i < starCount; i++) {
      const star = document.createElement('div');
      star.className = 'star';

      const size = Math.random() * 2.5 + 1;
      const x = Math.random() * 100;
      const y = Math.random() * 85;
      const duration = Math.random() * 3 + 2;
      const delay = Math.random() * 4;

      star.style.width = `${size}px`;
      star.style.height = `${size}px`;
      star.style.left = `${x}%`;
      star.style.top = `${y}%`;
      star.style.setProperty('--duration', `${duration}s`);
      star.style.animationDelay = `${delay}s`;

      starsContainer.appendChild(star);
    }
  }

  if (firefliesContainer) {
    const fireflyCount = window.innerWidth < 768 ? 14 : 24;
    for (let i = 0; i < fireflyCount; i++) {
      const firefly = document.createElement('div');
      firefly.className = 'firefly';

      const x = Math.random() * 95 + 2.5;
      const y = Math.random() * 60 + 35;
      const durationFloat = Math.random() * 5 + 6;
      const durationGlow = Math.random() * 2 + 1.5;
      const delay = Math.random() * 6;

      firefly.style.left = `${x}%`;
      firefly.style.top = `${y}%`;
      firefly.style.setProperty('--d-float', `${durationFloat}s`);
      firefly.style.setProperty('--d-glow', `${durationGlow}s`);
      firefly.style.animationDelay = `${delay}s`;

      firefliesContainer.appendChild(firefly);
    }
  }
}

/**
 * Genera partículas contextuales al tocar la pantalla
 */
function initTouchInteractiveParticles() {
  function getIconsForCurrentView() {
    if (currentView === 'birthday') {
      return ['🌸', '🌺', '💜', '✨', '💖', '⭐', '🎈'];
    } else if (currentView === 'yellow') {
      return ['🌻', '💛', '✨', '🌼', '💫', '💖'];
    }
    // Menú
    return ['✨', '💖', '💫', '🌸', '⭐'];
  }

  function createParticlesAt(x, y) {
    const icons = getIconsForCurrentView();
    const count = 3 + Math.floor(Math.random() * 3);

    for (let i = 0; i < count; i++) {
      const particle = document.createElement('div');
      particle.className = 'touch-particle';
      particle.textContent = icons[Math.floor(Math.random() * icons.length)];

      const fontSize = Math.random() * 14 + 16;
      const vx = (Math.random() - 0.5) * 110;
      const vy = -(Math.random() * 80 + 45);
      const rot = (Math.random() - 0.5) * 60;

      particle.style.fontSize = `${fontSize}px`;
      particle.style.left = `${x}px`;
      particle.style.top = `${y}px`;
      particle.style.setProperty('--vx', `${vx}px`);
      particle.style.setProperty('--vy', `${vy}px`);
      particle.style.setProperty('--rot', `${rot}deg`);

      document.body.appendChild(particle);

      particle.addEventListener('animationend', () => {
        particle.remove();
      });
    }
  }

  window.addEventListener('pointerdown', (e) => {
    // Si hace clic en un botón interactivo o el mensaje no obstaculizamos el clic
    if (e.target.closest('button') || e.target.closest('.photo-message')) {
      return;
    }
    createParticlesAt(e.clientX, e.clientY);
  });
}
