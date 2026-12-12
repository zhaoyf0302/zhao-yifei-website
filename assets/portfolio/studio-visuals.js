(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
  const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
  const chartGroups = document.querySelectorAll('[data-studio-chart]');
  if (!reducedMotion.matches && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('studio-motion');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(({isIntersecting, target}) => {
        if (!isIntersecting) return;
        target.classList.add('is-drawn');
        observer.unobserve(target);
      });
    }, {rootMargin:'0px 0px 24px 0px',threshold:.05});
    chartGroups.forEach(chart => observer.observe(chart));
  }
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) document.documentElement.classList.remove('studio-motion');
  });

  document.querySelector('.studio-flow-board').addEventListener('click', event => {
    const button = event.target.closest('[data-flow-node]');
    if (!button) return;
    const card = button.closest('[data-flow-view]');
    for (const node of card.querySelectorAll('[data-flow-node]')) {
      node.setAttribute('aria-pressed', String(node === button));
    }
    card.querySelector('.studio-node-detail').textContent = button.dataset.flowNote;
  });

  const watermarks = [...document.querySelectorAll('.studio-watermark')];
  let parallaxFrame = 0;
  function scheduleParallax() {
    if (parallaxFrame || reducedMotion.matches) return;
    parallaxFrame = requestAnimationFrame(() => {
      parallaxFrame = 0;
      for (const mark of watermarks) {
        const bounds = mark.closest('.pf-section').getBoundingClientRect();
        if (bounds.bottom < 0 || bounds.top > innerHeight) continue;
        const offset = Math.min(75, Math.max(-49, (innerHeight * .27 - bounds.top) * .135));
        mark.style.setProperty('--studio-parallax', Math.round(offset) + 'px');
      }
    });
  }
  addEventListener('scroll', scheduleParallax, {passive:true});
  addEventListener('resize', scheduleParallax, {passive:true});
  scheduleParallax();

  const readout = document.createElement('div');
  readout.className = 'studio-tip';
  readout.hidden = true;
  readout.setAttribute('role','tooltip');
  document.body.append(readout);
  let tooltipTarget = null;
  function showTooltip(target, pointer) {
    tooltipTarget = target;
    if (!target) {
      readout.hidden = true;
      return;
    }
    const parent = target.closest('dialog[open]') || document.body;
    if (readout.parentNode !== parent) parent.append(readout);
    readout.textContent = target.dataset.tip;
    readout.hidden = false;
    const bounds = target.getBoundingClientRect();
    const funnel = target.closest('.studio-funnel');
    readout.style.maxWidth = funnel ? Math.floor(funnel.getBoundingClientRect().width) + 'px' : '';
    const group = target.closest('.studio-meter-chart,.studio-funnel,.studio-time-comparison');
    const chart = group?.getBoundingClientRect() || bounds;
    const width = readout.offsetWidth;
    const height = readout.offsetHeight;
    const margin = 9;
    let left = chart.right + margin;
    let top = bounds.top + (bounds.height - height) / 2;
    if (funnel) {
      const x = pointer?.clientX ?? bounds.left + bounds.width / 2;
      const y = pointer?.clientY ?? bounds.top + bounds.height / 2;
      left = Math.max(margin, Math.min(x - width / 2, chart.right - width));
      top = Math.min(y, bounds.top) - height - margin;
      if (top < margin && chart.left >= width + margin * 2) {
        left = chart.left - width - margin;
        top = y - height / 2;
      }
    } else if (left + width > innerWidth - margin) {
      left = chart.left - width - margin;
      if (left < margin) {
        left = Math.min(innerWidth - width - margin, Math.max(margin, bounds.right - width));
        if (chart.top >= height + margin * 2) top = chart.top - height - margin;
        else if (chart.bottom + height + margin * 2 < innerHeight) top = chart.bottom + margin;
        else top = bounds.top >= height + margin * 2 ? bounds.top - height - margin : bounds.bottom + margin;
      }
    }
    top = Math.max(margin, Math.min(top, innerHeight - height - margin));
    readout.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)';
  }
  document.addEventListener('focusin', event => showTooltip(event.target.closest('[data-tip]')));
  document.addEventListener('focusout', () => showTooltip(null));
  document.addEventListener('scroll', () => {
    if (!tooltipTarget) return;
    const active = tooltipTarget.matches(':hover,:focus');
    const bounds = tooltipTarget.getBoundingClientRect();
    showTooltip(active && bounds.bottom > 0 && bounds.top < innerHeight ? tooltipTarget : null);
  }, {passive:true,capture:true});

  const cursor = document.querySelector('#studio-cursor');
  let frame = 0;
  let currentX = -20;
  let currentY = -20;
  let mouseX = -20;
  let mouseY = -20;
  let cursorRole = '';
  function animateCursor() {
    currentX += (mouseX - currentX) * .28;
    currentY += (mouseY - currentY) * .28;
    cursor.style.transform = 'translate3d(' + currentX.toFixed(1) + 'px,' + currentY.toFixed(1) + 'px,0)';
    frame = Math.abs(mouseX - currentX) + Math.abs(mouseY - currentY) > .3
      ? requestAnimationFrame(animateCursor) : 0;
  }
  function clearCursor() {
    cursor.classList.remove('is-visible');
    cursorRole = '';
    cursor.textContent = '';
    cancelAnimationFrame(frame);
    frame = 0;
  }
  document.addEventListener('pointermove', event => {
    if (!finePointer.matches || event.pointerType !== 'mouse') return;
    const datum = event.target.closest('[data-tip]');
    showTooltip(datum, event);
    const cover = event.target.closest('#highlights .pf-cover');
    if (datum || !cover || reducedMotion.matches || document.querySelector('dialog[open]')) {
      if (cursor.classList.contains('is-visible')) clearCursor();
      return;
    }
    const role = cover.dataset.offset === '0' && cover.querySelector('video') ? 'PLAY ▶' : 'DRAG ↔';
    const visible = cursor.classList.contains('is-visible');
    mouseX = Math.min(event.clientX + 12, innerWidth - 82);
    mouseY = Math.min(event.clientY + 15, innerHeight - 32);
    if (!visible) { currentX = mouseX; currentY = mouseY; }
    if (cursorRole !== role) {
      cursorRole = role;
      cursor.textContent = role;
    }
    cursor.classList.add('is-visible');
    if (!frame) frame = requestAnimationFrame(animateCursor);
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', () => { clearCursor(); showTooltip(null); });
  document.addEventListener('click', () => { clearCursor(); showTooltip(null); });

  const formatTime = seconds => {
    const whole = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
    return String(Math.floor(whole / 60)).padStart(2, '0') + ':' + String(whole % 60).padStart(2, '0');
  };
  function wirePlayer(video, controls) {
    const play = controls.querySelector('[data-screen-play]');
    const mute = controls.querySelector('[data-screen-mute]');
    const seek = controls.querySelector('[data-screen-seek]');
    const clock = controls.querySelector('[data-screen-clock]');
    function update() {
      const paused = video.paused || video.ended;
      play.textContent = paused ? '▶' : 'Ⅱ';
      play.setAttribute('aria-label', paused ? '播放' : '暂停');
      mute.textContent = video.muted ? '开声' : '静音';
      mute.setAttribute('aria-label', video.muted ? '取消静音' : '静音');
      mute.setAttribute('aria-pressed', String(video.muted));
      seek.disabled = !Number.isFinite(video.duration) || !video.duration;
      seek.value = seek.disabled ? 0 : video.currentTime / video.duration * 100;
      clock.textContent = formatTime(video.currentTime);
      seek.setAttribute('aria-valuetext', formatTime(video.currentTime) + ' / ' + formatTime(video.duration));
    }
    ['play','pause','ended','emptied','loadedmetadata','durationchange','timeupdate','volumechange'].forEach(
      type => video.addEventListener(type, update)
    );
    play.addEventListener('click', () => {
      if (video.paused) video.play().catch(update);
      else video.pause();
    });
    mute.addEventListener('click', () => { video.muted = !video.muted; });
    seek.addEventListener('input', () => {
      if (!seek.disabled) video.currentTime = video.duration * Number(seek.value) / 100;
    });
    update();
  }
  wirePlayer(document.querySelector('#pf-review-player'), document.querySelector('#studio-review-controls'));

  const reelDialog = document.querySelector('#studio-reel');
  const reelVideo = document.querySelector('#studio-reel-video');
  const reelOpen = document.querySelector('#studio-reel-open');
  const reelClose = document.querySelector('#studio-reel-close');
  wirePlayer(reelVideo, reelDialog);
  const reelChapters = [...reelDialog.querySelectorAll('[data-reel-time]')];
  let pendingReelTime = null;
  function selectReelChapter(time) {
    let active = reelChapters[0];
    for (const chapter of reelChapters) {
      if (time >= Number(chapter.dataset.reelTime)) active = chapter;
    }
    for (const chapter of reelChapters) chapter.setAttribute('aria-pressed', String(chapter === active));
  }
  reelVideo.addEventListener('loadedmetadata', () => {
    if (pendingReelTime === null) return;
    reelVideo.currentTime = pendingReelTime;
    pendingReelTime = null;
  });
  reelVideo.addEventListener('timeupdate', () => selectReelChapter(reelVideo.currentTime));
  reelChapters.forEach(chapter => chapter.addEventListener('click', () => {
    const time = Number(chapter.dataset.reelTime);
    selectReelChapter(time);
    if (reelVideo.readyState) reelVideo.currentTime = time;
    else pendingReelTime = time;
    reelVideo.play().catch(() => reelDialog.querySelector('[data-screen-play]').focus());
  }));
  reelOpen.addEventListener('click', () => {
    reelDialog.showModal();
    selectReelChapter(0);
    if (!reelVideo.hasAttribute('src')) reelVideo.src = reelVideo.dataset.src;
    else if (reelVideo.readyState) reelVideo.currentTime = 0;
    else pendingReelTime = 0;
    reelVideo.play().catch(() => reelDialog.querySelector('[data-screen-play]').focus());
    reelClose.focus({preventScroll:true});
  });
  reelClose.addEventListener('click', () => reelDialog.close());
  reelDialog.addEventListener('click', event => { if (event.target === reelDialog) reelDialog.close(); });
  reelDialog.addEventListener('close', () => {
    pendingReelTime = null;
    reelVideo.pause();
    reelOpen.focus({preventScroll:true});
  });

  const ratio = document.querySelector('#studio-review-ratio');
  const metricTitles = {likes:'点赞',favorites:'收藏',shares:'转发'};
  const numeric = value => {
    const raw = String(value);
    return Number(raw.replace(/[^\d.]/g,'')) * (raw.includes('万') ? 10000 : 1);
  };
  window.renderStudioRatios = work => {
    const numbers = Object.keys(metricTitles).map(key => ({key, amount:numeric(work.metrics[key])}));
    const total = numbers.reduce((sum, {amount}) => sum + amount, 0);
    ratio.replaceChildren();
    if (!total) return;
    const track = document.createElement('div');
    track.className = 'studio-ratio-track';
    track.setAttribute('aria-label','三项互动占比');
    const legend = document.createElement('div');
    legend.className = 'studio-ratio-legend';
    for (const {key, amount} of numbers) {
      const percent = (100 * amount / total).toFixed(1) + '%';
      const label = document.createElement('span');
      label.textContent = metricTitles[key] + ' ' + percent;
      legend.append(label);
      if (!amount) continue;
      const segment = document.createElement('span');
      segment.tabIndex = 0;
      segment.style.setProperty('--weight', String(amount));
      const tip = metricTitles[key] + ' ' + work.metrics[key] + ' · 占三项互动 ' + percent;
      segment.dataset.tip = tip;
      segment.setAttribute('aria-label', tip);
      track.append(segment);
    }
    const context = document.createElement('p');
    if (work.asset === 'axis') context.textContent = '转发量为点赞量的 ' + Math.round(numeric(work.metrics.shares) * 100 / numeric(work.metrics.likes)) + '%';
    else if (numeric(work.metrics.favorites) >= numeric(work.metrics.likes) * .8) {
      const ratioPercent = Math.round(numeric(work.metrics.favorites) * 100 / numeric(work.metrics.likes));
      context.textContent = '收藏量为点赞量的 ' + ratioPercent + '%';
    }
    ratio.append(track, legend);
    if (context.textContent) ratio.append(context);
  };
})();
