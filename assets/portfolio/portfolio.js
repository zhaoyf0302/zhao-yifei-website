(() => {
  const cases = window.portfolioCases;
  function modelLabel(work, short = false) {
    if (!work.model) return '';
    const {metric, label, name} = work.model;
    const ratio = Math.round(100 * Number(work.metrics[metric]) / Number(work.metrics.likes));
    return label + ' ' + ratio + '%' + (short ? '' : ' · ' + name);
  }
  const metricLabels = { likes: '点赞', comments: '评论', favorites: '收藏', shares: '分享' };
  document.querySelector('#pf-contact-wechat').textContent = 'WeChat：' + CONTACT_CONFIG.wechat;
  const phoneLink = document.querySelector('#pf-contact-phone');
  phoneLink.href = 'tel:' + CONTACT_CONFIG.phone;
  phoneLink.textContent = CONTACT_CONFIG.phone.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1 $2 $3') + ' ↗';
  document.querySelectorAll('[data-resume-download]').forEach(link => { link.href = CONTACT_CONFIG.resumePdf; });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const sectionIds = ['achievements', 'highlights', 'pipeline', 'ai-tools'];
  const sections = sectionIds.map(id => document.getElementById(id));
  const glass = document.querySelector('#pf-glass');
  const navItems = [...glass.querySelectorAll('.nav a')];
  const styles = getComputedStyle(document.documentElement);
  const easing = styles.getPropertyValue('--pf-ease').trim();
  const duration = parseInt(styles.getPropertyValue('--pf-time'), 10);
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const formatPosition = (number, total) =>
    String(number).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
  const workflow = document.querySelector('.pf-workflow');
  const workflowIndex = workflow.querySelector('.pf-workflow-index');
  const workflowLinks = [...workflowIndex.querySelectorAll('a')];
  const workflowPanels = [...workflow.querySelectorAll('.pf-workflow-step')];
  const workflowCount = workflow.querySelector('#pf-workflow-count');
  let currentStep;
  let scrollFrame;

  function updateNavigation() {
    scrollFrame = null;
    glass.classList.toggle('is-scrolled', scrollY > 18);
    const reference = innerHeight * .34;
    const active = sections.findLast(section => section.getBoundingClientRect().top < reference);
    for (const item of navItems) {
      if (active && item.hash === '#' + active.id) item.setAttribute('aria-current', 'location');
      else item.removeAttribute('aria-current');
    }
    const step = Math.max(0, workflowPanels.findLastIndex(panel => panel.getBoundingClientRect().top < reference));
    if (step === currentStep) return;
    currentStep = step;
    workflowCount.textContent = formatPosition(step + 1, workflowPanels.length);
    workflowIndex.style.setProperty('--pf-workflow-progress', (step + 1) / workflowPanels.length);
    workflowLinks.forEach((link, i) => {
      if (step === i) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function scheduleNavigation() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNavigation);
  }
  addEventListener('scroll', scheduleNavigation, { passive: true });
  addEventListener('resize', scheduleNavigation, { passive: true });
  updateNavigation();

  const marquee = document.querySelector('.pf-marquee');
  const marqueeButton = marquee.querySelector('button');
  marqueeButton.addEventListener('click', () => {
    const paused = marquee.dataset.paused !== 'true';
    marquee.dataset.paused = paused;
    marqueeButton.setAttribute('aria-label', paused ? '继续滚动能力索引' : '暂停能力索引滚动');
    marqueeButton.firstElementChild.textContent = paused ? '▶' : 'Ⅱ';
  });
  if ('IntersectionObserver' in window) {
    const rec = document.querySelector('.pf-screen-meta i');
    const animated = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.toggleAttribute('data-offscreen', !entry.isIntersecting);
    });
    animated.observe(marquee);
    animated.observe(rec);
  }

  const canTrack = event => finePointer.matches && !motion.matches && event.pointerType === 'mouse';

  document.querySelectorAll('[data-spotlight]').forEach(card => {
    const spot = document.createElement('span');
    spot.className = 'pf-pointer-light';
    spot.setAttribute('aria-hidden', 'true');
    card.prepend(spot);
    let frame;
    card.addEventListener('pointermove', event => {
      if (!canTrack(event)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = card.getBoundingClientRect();
        spot.style.transform = `translate3d(${event.clientX - box.left - 150}px,${event.clientY - box.top - 150}px,0)`;
        card.classList.add('is-lit');
      });
    });
    card.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      card.classList.remove('is-lit');
    });
  });

  for (const region of [glass, document.querySelector('.pf-carousel-actions')]) {
    const magnets = [...region.querySelectorAll('[data-magnetic]')];
    let frame;
    function release(target) {
      if (!target.classList.contains('is-tracking')) return;
      target.classList.remove('is-tracking');
      target.style.removeProperty('transform');
    }
    region.addEventListener('pointermove', event => {
      if (!canTrack(event)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        for (const target of magnets) {
          const box = target.getBoundingClientRect();
          const x = event.clientX - box.left;
          const y = event.clientY - box.top;
          if (x < -13 || x > box.width + 13 || y < -13 || y > box.height + 13) {
            release(target);
            continue;
          }
          const dx = Math.max(-4, Math.min(4, (x / box.width - .5) * 6));
          const dy = Math.max(-3, Math.min(3, (y / box.height - .5) * 4));
          target.classList.add('is-tracking');
          target.style.transform = `translate3d(${dx}px,${dy}px,0)`;
        }
      });
    });
    region.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      magnets.forEach(release);
    });
  }

  function connectDrag(surface, update, finish, canStart = () => true) {
    let drag;
    let suppressClick = false;
    surface.addEventListener('dragstart', event => event.preventDefault());
    surface.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || !canStart()) return;
      suppressClick = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: event.timeStamp, dx: 0, active: false };
    });
    surface.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      drag.dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(dy) > 9 && Math.abs(dy) >= Math.abs(drag.dx)) { drag = null; return; }
        if (Math.abs(drag.dx) < 9) return;
        drag.active = true;
        surface.setPointerCapture(drag.id);
        surface.classList.add('is-dragging');
      }
      if (!motion.matches) update(drag.dx);
    });
    function end(event, cancelled) {
      if (!drag || drag.id !== event.pointerId) return;
      const { active, dx, start } = drag;
      drag = null;
      if (!active) return;
      surface.classList.remove('is-dragging');
      suppressClick = true;
      const velocity = dx / Math.max(1, event.timeStamp - start);
      const completed = !cancelled && (Math.abs(dx) >= 36 || (Math.abs(dx) > 17 && Math.abs(velocity) > .36));
      finish(completed ? Math.sign(dx) : 0, dx, velocity);
    }
    surface.addEventListener('pointerup', event => end(event, false));
    surface.addEventListener('pointercancel', event => end(event, true));
    surface.addEventListener('lostpointercapture', event => {
      if (event.target === surface) end(event, true);
    });
    surface.addEventListener('click', event => {
      if (!suppressClick || event.detail === 0) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClick = false;
    }, { capture: true });
  }

  const showcase = document.querySelector('.pf-showcase');
  const track = showcase.querySelector('.pf-covers');
  const dotsRoot = showcase.querySelector('.pf-dots');
  const coverTemplate = document.querySelector('#pf-cover-template');
  const slideLabel = document.querySelector('#pf-slide-label');
  const slideTitle = document.querySelector('#pf-slide-title');
  const slideMetric = document.querySelector('#pf-slide-metric');
  const reviewButton = document.querySelector('#pf-open-review');
  const screenIndex = showcase.querySelector('#pf-screen-index');

  function createCaseCard(work) {
    const card = coverTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.slide = work.asset;
    card.setAttribute('aria-label', work.title);
    const media = card.querySelector('.pf-cover-visual');
    const badge = card.querySelector('.pf-cover-badge');
    if (work.cover) {
      const photo = new Image(540, 960);
      photo.alt = '';
      photo.decoding = 'async';
      photo.src = work.cover;
      media.append(photo);
    }
    if (!work.cover && !work.preview) {
      const status = document.createElement('span');
      status.className = 'pf-media-unavailable';
      const label = document.createElement('span');
      label.textContent = '原片待补';
      status.append(label);
      media.append(status);
    }
    badge.textContent = modelLabel(work, true) || work.commercialBadge || work.metrics.likes + ' 赞';
    if (work.preview) {
      const video = document.createElement('video');
      video.className = 'pf-cover-video';
      video.dataset.src = work.preview;
      video.muted = video.loop = video.playsInline = true;
      video.preload = 'none';
      video.setAttribute('aria-hidden', 'true');
      video.tabIndex = -1;
      const preview = document.createElement('span');
      preview.className = 'pf-motion-label';
      preview.setAttribute('aria-hidden', 'true');
      preview.append(document.createElement('i'), ' PREVIEW');
      media.append(video, preview);
    }
    return card;
  }

  const slides = cases.map(createCaseCard);
  const dots = cases.map((work, index) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.dataset.dot = index;
    dot.setAttribute('aria-label', work.title);
    return dot;
  });
  track.replaceChildren(...slides);
  dotsRoot.replaceChildren(...dots);
  const videos = slides.map(slide => slide.querySelector('video[data-src]'));
  let current = 0;
  let hovered;
  let inView = !('IntersectionObserver' in window);
  let reviewIsOpen = false;
  let previewTarget;

  function formatMetrics(work) {
    const { likes, favorites, shares } = work.metrics;
    return likes + ' 赞 · ' + favorites + ' 收藏 · ' + shares + ' 分享';
  }

  function refreshPreview() {
    const next = inView && !reviewIsOpen && !document.hidden && !motion.matches
      ? (videos[hovered] || videos[current]) : null;
    if (previewTarget === next) return;
    if (previewTarget) previewTarget.pause();
    previewTarget = next;
    if (!next || next.dataset.unavailable === 'true') return;
    if (!next.hasAttribute('src')) next.src = next.dataset.src;
    next.muted = true;
    next.play().catch(() => {
      if (previewTarget === next) next.closest('.pf-cover').classList.remove('is-playing');
    });
  }

  videos.forEach(video => {
    if (!video) return;
    const card = video.closest('.pf-cover');
    video.addEventListener('playing', () => {
      if (video === previewTarget) card.classList.add('is-playing');
      else video.pause();
    });
    video.addEventListener('pause', () => card.classList.remove('is-playing'));
    video.addEventListener('error', () => {
      video.dataset.unavailable = 'true';
      card.classList.remove('is-playing');
    });
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .24;
      if (!inView) hovered = undefined;
      refreshPreview();
    }, {threshold:.24}).observe(track);
  }
  document.addEventListener('visibilitychange', refreshPreview);
  motion.addEventListener('change',refreshPreview);

  function go(index) {
    const total = slides.length;
    current = (index + total) % total;
    const range = Math.floor(total / 2);
    slides.forEach((slide, i) => {
      const offset = (i - current + total + range) % total - range;
      slide.dataset.offset = offset;
      slide.tabIndex = Math.abs(offset) > 2 ? -1 : 0;
      slide.setAttribute('aria-pressed', String(i === current));
      dots[i].setAttribute('aria-current', String(i === current));
    });
    screenIndex.textContent = formatPosition(current + 1, total);
    const selected = cases[current];
    slideLabel.classList.toggle('is-model', !!selected.model);
    slideLabel.textContent = modelLabel(selected) || [selected.label, selected.commercialBadge].filter(Boolean).join(' · ');
    slideTitle.textContent = selected.title;
    slideMetric.textContent = formatMetrics(selected);
    refreshPreview();
  }

  function arrow(event) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    go(current + (event.key === 'ArrowRight' ? 1 : -1));
  }
  showcase.addEventListener('keydown', arrow);
  showcase.querySelector('.prev').addEventListener('click', () => go(current - 1));
  showcase.querySelector('.next').addEventListener('click', () => go(current + 1));
  dots.forEach((dot, i) => dot.addEventListener('click', () => go(i)));
  slides.forEach((slide, i) => {
    slide.addEventListener('click', () => {
      if (i === current) openReview(current, slide);
      else go(i);
    });
    slide.addEventListener('pointerenter', event => {
      if (!canTrack(event)) return;
      hovered = i;
      refreshPreview();
    });
    slide.addEventListener('pointerleave', () => {
      if (hovered !== i) return;
      hovered = undefined;
      refreshPreview();
    });
  });
  connectDrag(track, distance => {
    track.style.setProperty('--pf-track-drag', Math.max(-185, Math.min(185, distance * .82)) + 'px');
  }, direction => {
    track.style.removeProperty('--pf-track-drag');
    if (direction) go(current - direction);
  });
  go(current);

  const dialogue = document.querySelector('#pf-review');
  const reviewClose = document.querySelector('#pf-review-close');
  const reviewScroll = dialogue.querySelector('.pf-review-scroll');
  const reviewTag = document.querySelector('#pf-review-tag');
  const reviewTitle = document.querySelector('#pf-review-title');
  const reviewMetric = document.querySelector('#pf-review-metric');
  const reviewDataLabel = document.querySelector('#pf-review-data-label');
  const reviewIntro = document.querySelector('#pf-review-intro');
  const reviewVisual = document.querySelector('#pf-review-visual');
  const reviewCover = document.querySelector('#pf-review-cover');
  const reviewCredit = document.querySelector('#pf-review-credit');
  const reviewLead = dialogue.querySelector('.pf-review-lead');
  const playerColumn = dialogue.querySelector('.pf-review-player-column');
  const reviewPlayer = document.querySelector('#pf-review-player');
  const mediaStatus = document.querySelector('#pf-review-media-status');
  const reviewControls = document.querySelector('#studio-review-controls');
  const reviewPlay = document.querySelector('#pf-review-play');
  const watchFull = document.querySelector('#pf-watch-full');
  const reviewUnavailable = document.querySelector('#pf-full-unavailable');
  const reviewFeishu = document.querySelector('#pf-view-feishu');
  const reviewTabs = cases.map(work => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'pf-case-tab';
    tab.dataset.case = work.asset;
    tab.textContent = work.shortTitle || work.title;
    tab.title = work.title;
    tab.setAttribute('aria-label',work.title);
    return tab;
  });
  dialogue.querySelector('.pf-case-list').replaceChildren(...reviewTabs);
  const chapterButtons = [...dialogue.querySelectorAll('[data-case-chapter]')];
  const reviewChapters = [...dialogue.querySelectorAll('.pf-chapter')];
  const reviewMedia = dialogue.querySelector('.pf-review-media');
  let playbackAttempt = 0;

  function resetFullPlayer() {
    playbackAttempt++;
    reviewMedia.removeAttribute('data-video-ready');
    reviewPlayer.pause();
    reviewControls.hidden = true;
    reviewPlayer.hidden = true;
    reviewPlayer.tabIndex = -1;
    reviewPlayer.setAttribute('aria-hidden', 'true');
    reviewPlayer.removeAttribute('poster');
    if (reviewPlayer.hasAttribute('src')) {
      reviewPlayer.removeAttribute('src');
      reviewPlayer.load();
    }
  }

  function activateFull(event) {
    const link = event.currentTarget;
    if (!link.dataset.inline) return;
    event.preventDefault();
    if (reviewMedia.hasAttribute('data-video-ready')) {
      if (reviewPlayer.paused) reviewPlayer.play().catch(() => {});
      reviewControls.querySelector('[data-screen-play]').focus({preventScroll:true});
      return;
    }
    const attempt = ++playbackAttempt;
    reviewPlayer.play().then(() => {
      const revealFrame = () => {
        if (attempt !== playbackAttempt || !dialogue.open) return;
        reviewMedia.dataset.videoReady = 'true';
        reviewPlay.hidden = true;
        reviewPlayer.removeAttribute('aria-hidden');
        reviewControls.hidden = false;
        reviewControls.querySelector('[data-screen-play]').focus({preventScroll:true});
      };
      if ('requestVideoFrameCallback' in reviewPlayer) reviewPlayer.requestVideoFrameCallback(revealFrame);
      else requestAnimationFrame(revealFrame);
    }).catch(() => {
      // Keep the poster and the play control available if playback is interrupted.
    });
  }
  reviewPlay.addEventListener('click', activateFull);
  watchFull.addEventListener('click', activateFull);

  function renderReview(index) {
    const selected = cases[index];
    reviewTag.textContent = selected.kind + ' · ' + selected.label;
    reviewTitle.textContent = selected.title;
    const modelTag = document.getElementById('pf-model-tag');
    modelTag.textContent = modelLabel(selected);
    modelTag.hidden = !selected.model;
    reviewDataLabel.textContent = '抖音互动 · ' + selected.checked.replaceAll('-', '.');
    reviewMetric.replaceChildren(...Object.entries(metricLabels).map(([key, title]) => {
      const cell = document.createElement('li');
      const amount = document.createElement('strong');
      const label = document.createElement('span');
      amount.textContent = selected.metrics[key];
      label.textContent = title;
      cell.append(amount, label);
      return cell;
    }));
    window.renderStudioRatios?.(selected);
    reviewIntro.textContent = selected.summary;
    resetFullPlayer();
    const inline = selected.fullVideo?.startsWith('assets/');
    const portrait = !!(inline || selected.portrait);
    const poster = portrait ? (selected.inlinePoster || selected.cover) : selected.poster;
    const missingPortrait = portrait && !poster && !inline;
    dialogue.classList.toggle('pf-review-portrait', portrait);
    playerColumn.hidden = !portrait;
    const mediaParent = portrait ? playerColumn : reviewLead;
    if (reviewVisual.parentElement !== mediaParent) mediaParent.append(reviewVisual);
    reviewVisual.hidden = !poster && !missingPortrait && !inline;
    mediaStatus.hidden = !missingPortrait;
    reviewCover.hidden = !poster;
    reviewCredit.textContent = [selected.author, selected.published.slice(0,10), selected.caption].join(' · ');
    reviewUnavailable.hidden = !!selected.fullVideo;
    for (const link of [reviewPlay,watchFull]) {
      link.hidden = !selected.fullVideo;
      if (selected.fullVideo) link.href = selected.fullVideo;
      else link.removeAttribute('href');
      if (inline) link.dataset.inline = 'true';
      else delete link.dataset.inline;
    }
    if (poster) {
      reviewCover.src = poster;
      reviewCover.alt = selected.title + '的作品画面';
    } else {
      reviewCover.removeAttribute('src');
      reviewCover.alt = '';
    }
    if (inline) {
      if (poster) reviewPlayer.poster = poster;
      reviewPlayer.src = selected.fullVideo;
      reviewPlayer.hidden = false;
    }
    reviewChapters.forEach((chapter, i) => {
      chapter.querySelector('.pf-chapter-copy').replaceChildren(...selected.body[i].map(text => {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        return paragraph;
      }));
    });
    const feishu = selected.links.find(link => link.url.includes('feishu.cn'));
    reviewFeishu.hidden = !feishu;
    if (feishu) reviewFeishu.href = feishu.url;
    else reviewFeishu.removeAttribute('href');
    reviewTabs.forEach((tab, tabIndex) => tab.setAttribute('aria-current', String(tabIndex === index)));
    chapterButtons.forEach(button => button.removeAttribute('aria-current'));
    reviewScroll.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openReview(index, trigger) {
    renderReview(index);
    portfolioMotion.open(dialogue, trigger);
    reviewIsOpen = true;
    refreshPreview();
    reviewScroll.scrollTo({ top: 0, behavior: 'instant' });
    reviewClose.focus({ preventScroll: true });
  }

  reviewButton.addEventListener('click', () => openReview(current, reviewButton));
  dialogue.addEventListener('close', () => {
    if (dialogue.open) return;
    resetFullPlayer();
    reviewIsOpen = false;
    hovered = undefined;
    refreshPreview();

  });
  reviewTabs.forEach((tab, index) => tab.addEventListener('click', () => renderReview(index)));
  chapterButtons.forEach((button, i) => button.addEventListener('click', () => {
    const chapter = reviewChapters[i];
    const top = reviewScroll.scrollTop + chapter.getBoundingClientRect().top - reviewScroll.getBoundingClientRect().top - 8;
    reviewScroll.scrollTo({ top, behavior: motion.matches ? 'instant' : 'smooth' });
    chapterButtons.forEach((item, j) => item.setAttribute('aria-current', String(i === j)));
  }));

  // Director's notebook. Keep video and review controls local to this section.
  const library = document.getElementById('ai-tools');
  const players = [...library.querySelectorAll('video')];
  function pauseClips() {
    players.forEach(player => player.pause());
  }
  function choose(group, target) {
    pauseClips();
    library.querySelectorAll('[data-kb="' + group + '"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-controls') === target));
    });
    library.querySelectorAll('[data-deck="' + group + '"]').forEach(panel => {
      panel.hidden = panel.id !== target;
    });
  }
  library.querySelectorAll('[data-kb]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') !== 'true') choose(button.dataset.kb, button.getAttribute('aria-controls'));
    });
  });
  document.querySelectorAll('[data-open-kb]').forEach(a => {
    a.addEventListener('click', () => choose('main', a.dataset.openKb));
  });
  library.querySelectorAll('[data-kb-review]').forEach(button => {
    button.addEventListener('click', () => {
      const index = cases.findIndex(work => work.asset === button.dataset.kbReview);
      if (index < 0) return;
      pauseClips();
      openReview(index, button);
    });
  });
  if ('IntersectionObserver' in window) {
    const observeClips = new IntersectionObserver(events => {
      events.forEach(event => { if (!event.isIntersecting) event.target.pause(); });
    });
    players.forEach(player => observeClips.observe(player));
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseClips(); });
  const toast = document.querySelector('#pf-toast');
  let toastTimer;
  function fallbackCopy(value) {
    const focused = document.activeElement;
    const input = document.createElement('textarea');
    input.value = value;
    input.className = 'pf-copy-helper';
    input.readOnly = true;
    document.body.append(input);
    input.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      input.remove();
      focused?.focus({preventScroll:true});
    }
  }
  document.querySelectorAll('[data-contact-copy]').forEach(button => {
    button.addEventListener('click', async () => {
      const type = button.dataset.contactCopy;
      const value = CONTACT_CONFIG[type];
      let copied;
      try {
        await navigator.clipboard.writeText(value);
        copied = true;
      } catch {
        copied = fallbackCopy(value);
      }
      const label = type === 'wechat' ? '微信号' : '邮箱';
      toast.textContent = copied ? label + '已复制，期待沟通' : label + ' ' + value;
      toast.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('is-visible'),copied ? 3000 : 5500);
    });
  });
})();

// The four-column reading view is derived from the published work notes.
// Preserve the separate Feishu screenshot, including its original column names.
(() => {
  const dialog = document.getElementById('lightbox');
  const viewport = document.getElementById('proof-viewport');
  const image = document.getElementById('lightbox-image');
  const sheet = document.getElementById('topic-sheet');
  const tools = document.getElementById('topic-tools');
  const toggle = document.getElementById('topic-switch');
  const zoom = document.getElementById('topic-scale');
  const original = document.getElementById('pf-lightbox-original');
  const body = sheet.querySelector('tbody');
  for (const work of window.portfolioCases.filter(work => work.topic && work.fullVideo)) {
    const row = body.insertRow();
    for (const value of [work.title, work.topic.angle, work.topic.hook]) {
      row.insertCell().textContent = value;
    }
    const link = document.createElement('a');
    link.href = work.links.find(link => link.url.includes('douyin.com'))?.url || work.fullVideo;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = '查看作品 ↗';
    link.setAttribute('aria-label', '查看作品《' + work.title + '》');
    row.insertCell().append(link);
  }
  function setZoom(expanded) {
    dialog.classList.toggle('is-zoomed', expanded);
    zoom.setAttribute('aria-pressed', String(expanded));
    zoom.textContent = expanded ? '恢复比例 −' : '放大局部 ＋';
  }
  function showTopics(asImage) {
    sheet.hidden = asImage;
    image.hidden = !asImage;
    zoom.hidden = original.hidden = !asImage;
    toggle.textContent = asImage ? '看选题整理' : '看飞书截图';
    document.getElementById('lightbox-kind').textContent = asImage ? '飞书原图' : '根据本站作品复盘整理';
    setZoom(false);
    viewport.scrollTo(0,0);
  }
  document.querySelectorAll('[data-lightbox]').forEach(trigger => trigger.addEventListener('click', () => {
    const topics = trigger.hasAttribute('data-topics');
    tools.hidden = !topics;
    viewport.tabIndex = topics || dialog.classList.contains('is-rewrite') ? 0 : -1;
    if (topics) showTopics(false);
    else {
      sheet.hidden = true;
      image.hidden = false;
      setZoom(false);
    }
    viewport.scrollTo({top:0,left:0,behavior:'instant'});
    dialog.querySelector('.lightbox-inner').scrollTop = 0;
  }));
  toggle.addEventListener('click', () => showTopics(image.hidden));
  function magnify(x,y) {
    const w = image.offsetWidth;
    const left = viewport.scrollLeft;
    const top = viewport.scrollTop;
    setZoom(!dialog.classList.contains('is-zoomed'));
    const ratio = image.offsetWidth / w;
    viewport.scrollTo({left:(left + x) * ratio - x, top:(top + y) * ratio - y, behavior:'instant'});
  }
  zoom.addEventListener('click', () => magnify(viewport.clientWidth / 2, viewport.clientHeight / 2));
  image.addEventListener('click', event => {
    if (!dialog.classList.contains('has-topics')) return;
    const bounds = viewport.getBoundingClientRect();
    magnify(event.clientX - bounds.left, event.clientY - bounds.top);
  });
})();
