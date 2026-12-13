(() => {
  'use strict';
  const stage = document.getElementById('rotation-stage');
  const picture = document.getElementById('rotation-image');
  const range = document.getElementById('rotation-range');
  const previous = document.getElementById('rotate-previous');
  const next = document.getElementById('rotate-next');
  const position = document.getElementById('rotation-position');
  const help = document.getElementById('rotation-help');
  const play = document.getElementById('rotation-play');
  const video = document.getElementById('rotation-video');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const frameCount = 144;
  const step = frameCount / 8;
  const wrap = value => ((value % frameCount) + frameCount) % frameCount;
  let frame = step;
  let ready = false;
  let gesture = null;
  let animation = 0;
  let waiting = false;
  let photo = 1;

  function sync() {
    const degrees = Math.round(frame * 360 / frameCount);
    range.value = frame;
    position.textContent = degrees + '°';
    range.setAttribute('aria-valuetext', degrees + ' degrees');
  }

  function showPhoto() {
    const index = Math.round(frame / step) % 8;
    if (index === photo) return;
    photo = index;
    picture.removeAttribute('srcset');
    picture.src = './assets/rotation/base/0' + (index + 1) + '.webp';
    picture.alt = 'Fibonacci One, view ' + (index + 1) + ' of 8';
  }

  function seek() {
    if (!ready) return;
    if (video.seeking) {
      waiting = true;
      return;
    }
    waiting = false;
    video.currentTime = (frame + 0.25) * video.duration / frameCount;
  }

  function show(value) {
    frame = wrap(Math.round(value));
    sync();
    if (ready) seek();
    else showPhoto();
  }

  function stop() {
    cancelAnimationFrame(animation);
    video.pause();
    play.textContent = 'Play 360°';
  }

  function turn(delta) {
    stop();
    if (!ready || reduced.matches) return show(frame + delta);
    const start = frame;
    const time = performance.now();
    function tick(now) {
      const t = Math.min(1, (now - time) / 360);
      show(start + delta * t * t * (3 - 2 * t));
      if (t < 1) animation = requestAnimationFrame(tick);
    }
    animation = requestAnimationFrame(tick);
  }

  video.addEventListener('loadeddata', () => {
    ready = true;
    seek();
  }, { once: true });

  video.addEventListener('seeked', () => {
    if (!ready || !video.paused) return;
    if (waiting) return seek();
    picture.hidden = true;
    video.style.opacity = '1';
    play.hidden = false;
    stage.dataset.viewer = 'video';
    help.textContent = 'Drag to rotate';
  });

  function fallback() {
    stop();
    ready = false;
    video.style.opacity = '0';
    picture.hidden = false;
    play.hidden = true;
    stage.dataset.viewer = 'photos';
    help.textContent = 'Drag to explore 8 views';
    showPhoto();
  }

  video.addEventListener('error', fallback);
  play.addEventListener('click', async () => {
    if (!video.paused) return stop();
    cancelAnimationFrame(animation);
    waiting = false;
    try {
      await video.play();
      play.textContent = 'Pause';
    } catch (error) {
      if (error.name !== 'AbortError') fallback();
      return;
    }
    function update() {
      if (video.paused) return;
      frame = wrap(Math.floor(video.currentTime * frameCount / video.duration));
      sync();
      animation = requestAnimationFrame(update);
    }
    update();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  range.addEventListener('input', () => {
    stop();
    show(Number(range.value));
  });
  previous.addEventListener('click', () => turn(-step));
  next.addEventListener('click', () => turn(step));
  stage.addEventListener('dragstart', event => event.preventDefault());
  stage.addEventListener('pointerdown', event => {
    if (gesture || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
    stop();
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, start: frame, direction: null };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!gesture.direction && Math.max(Math.abs(dx), Math.abs(dy)) > 6) gesture.direction = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
    if (gesture.direction !== 'horizontal') return;
    stage.classList.add('is-dragging');
    show(gesture.start + dx * frameCount / stage.clientWidth);
  });
  function end(event) {
    if (!gesture || event.pointerId !== gesture.id) return;
    const id = gesture.id; gesture = null;
    stage.classList.remove('is-dragging');
    if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
  }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => stage.addEventListener(type, end));
  sync();
  function loadVideo() {
    video.src = './assets/rotation/one-360-v2.mp4';
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        loadVideo();
      }
    }, { rootMargin: '500px' });
    observer.observe(stage);
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    }).observe(stage);
  } else loadVideo();
})();
