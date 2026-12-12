(() => {
  const cases = window.portfolioCases;
  const metricLabels = { likes: '点赞', favorites: '收藏', shares: '转发' };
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
  const countDuration = 420;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const formatPosition = (number, total) =>
    String(number).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
  const revealedGroups = [
    '#achievements :is(.pf-meter, .pf-account, .pf-marquee)',
    '#highlights .pf-carousel-caption',
    '#ai-tools :is(.pf-tech, .pf-stack)',
  ];

  function countUp(label) {
    const goal = Number(label.dataset.countTarget);
    const start = performance.now();
    label.textContent = '0';
    function frame(now) {
      const time = motion.matches ? 1 : Math.min(1, (now - start) / countDuration);
      label.textContent = Math.round(goal * (1 - Math.pow(1 - time, 3)));
      if (time < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if ('IntersectionObserver' in window && !motion.matches) {
    const reveals = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        if (entry.target.classList.contains('pf-title')) entry.target.dataset.pfMask = 'shown';
        else entry.target.dataset.pfReveal = 'shown';
        reveals.unobserve(entry.target);
      });
    }, { threshold: .05, rootMargin: '0px 0px 110px 0px' });
    revealedGroups.forEach(selector => {
      document.querySelectorAll(selector).forEach((element, index) => {
        element.dataset.pfReveal = 'pending';
        element.style.setProperty('--pf-reveal-delay', Math.min(index, 3) * 12 + 'ms');
        reveals.observe(element);
      });
    });

    document.querySelectorAll('.pf-title').forEach(title => {
      title.dataset.pfMask = 'pending';
      reveals.observe(title);
    });

    const counters = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        counters.unobserve(entry.target);
        const label = entry.target.querySelector('[data-count-target]');
        if (label && !motion.matches) countUp(label);
      });
    }, { threshold: .15, rootMargin: '0px 0px 75px 0px' });
    document.querySelectorAll('.pf-metrics article:has([data-count-target])').forEach(article => counters.observe(article));
  }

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
    badge.textContent = work.commercialBadge || work.metrics.likes + ' 赞';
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
    return likes + ' 赞 · ' + favorites + ' 收藏 · ' + shares + ' 转发';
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
    slideLabel.textContent = selected.commercialBadge ? selected.label + ' · ' + selected.commercialBadge : selected.label;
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
  const reviewSources = document.querySelector('#pf-review-sources');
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
    tab.textContent = work.title;
    return tab;
  });
  dialogue.querySelector('.pf-case-list').replaceChildren(...reviewTabs);
  const chapterButtons = [...dialogue.querySelectorAll('[data-case-chapter]')];
  const reviewChapters = [...dialogue.querySelectorAll('.pf-chapter')];
  const reviewMedia = dialogue.querySelector('.pf-review-media');
  let reviewTrigger;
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
    reviewDataLabel.textContent = '作品数据';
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
    reviewCredit.textContent = selected.caption;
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
    reviewSources.replaceChildren(...selected.links.filter(link => link !== feishu && link.url !== selected.fullVideo).map(({ label, url }) => {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = label + ' ↗';
      return link;
    }));
    reviewTabs.forEach((tab, tabIndex) => tab.setAttribute('aria-current', String(tabIndex === index)));
    chapterButtons.forEach(button => button.removeAttribute('aria-current'));
    reviewScroll.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openReview(index, trigger) {
    reviewTrigger = trigger;
    renderReview(index);
    dialogue.showModal();
    reviewIsOpen = true;
    refreshPreview();
    reviewScroll.scrollTo({ top: 0, behavior: 'instant' });
    reviewClose.focus({ preventScroll: true });
  }

  reviewButton.addEventListener('click', () => openReview(current, reviewButton));
  reviewClose.addEventListener('click', () => dialogue.close());
  dialogue.addEventListener('click', event => { if (event.target === dialogue) dialogue.close(); });
  dialogue.addEventListener('close', () => {
    resetFullPlayer();
    reviewIsOpen = false;
    hovered = undefined;
    refreshPreview();
    reviewTrigger?.focus({ preventScroll: true });
  });
  reviewTabs.forEach((tab, index) => tab.addEventListener('click', () => renderReview(index)));
  chapterButtons.forEach((button, i) => button.addEventListener('click', () => {
    const chapter = reviewChapters[i];
    const top = reviewScroll.scrollTop + chapter.getBoundingClientRect().top - reviewScroll.getBoundingClientRect().top - 8;
    reviewScroll.scrollTo({ top, behavior: motion.matches ? 'instant' : 'smooth' });
    chapterButtons.forEach((item, j) => item.setAttribute('aria-current', String(i === j)));
  }));

  const techButtons = [...document.querySelectorAll('[data-tech-index]')];
  const techPanels = techButtons.map(button => document.getElementById(button.getAttribute('aria-controls')));
  const stack = document.querySelector('.pf-stack');
  const stackCards = [...stack.querySelectorAll('[data-stack-card]')];
  const stackHit = stack.querySelector('.pf-stack-hit');
  const stackZoom = stack.querySelector('.pf-stack-zoom');
  const count = stack.querySelector('#pf-stack-count');
  const caption = stack.querySelector('#pf-stack-caption');
  const flowViews = [...document.querySelectorAll('[data-flow-view]')];
  let stackIndex = 0;
  let isSwapping = false;
  let queuedTech = null;
  let expandedTech = 0;

  function expandTech(index) {
    if (expandedTech === index) return;
    expandedTech = index;
    techButtons.forEach((button, i) => {
      const active = i === index;
      button.setAttribute('aria-expanded', String(active));
      button.closest('.pf-tech-entry').dataset.active = String(active);
      techPanels[i].inert = !active;
    });
  }

  function selectTech(index) {
    expandTech(index);
    if (isSwapping) {
      queuedTech = index;
      return;
    }
    if (index === stackIndex) return;
    const next = (stackIndex + 1) % stackCards.length;
    swap(index === next ? 1 : -1);
  }

  techButtons.forEach((button, i) => button.addEventListener('click', () => selectTech(i)));

  function renderStack(index, announce = true) {
    stackIndex = (index + stackCards.length) % stackCards.length;
    stackCards.forEach((card, i) => {
      card.dataset.depth = (i - stackIndex + stackCards.length) % stackCards.length;
      card.setAttribute('aria-hidden', String(i !== stackIndex));
      card.inert = i !== stackIndex;
    });
    flowViews.forEach((view, i) => { view.hidden = i !== stackIndex; });
    const { title, description } = stackCards[stackIndex].dataset;
    if (caption.textContent !== title) caption.textContent = title;
    stackZoom.dataset.title = title;
    stackZoom.dataset.description = description;
    stackZoom.setAttribute('aria-label', '查看' + title + '原图');
    if (queuedTech === null) expandTech(stackIndex);
    if (announce) count.textContent = formatPosition(stackIndex + 1, stackCards.length);
  }

  function dragPose(distance) {
    const x = Math.max(-175, Math.min(175, distance * .82));
    return `translate3d(${x}px,${-Math.abs(x) * .075}px,0) rotate(${x * .064}deg) scale(1)`;
  }

  async function swap(direction, distance = 0, velocity = 0) {
    if (isSwapping) return;
    const next = stackIndex + direction;
    const departing = stackCards[stackIndex];
    if (motion.matches) {
      departing.style.removeProperty('transform');
      renderStack(next);
      return;
    }
    isSwapping = true;
    stack.setAttribute('aria-busy', 'true');
    const exitDistance = Math.min(departing.offsetWidth * .64, 195);
    const start = dragPose(distance);
    const flight = `translate3d(${exitDistance * direction}px,-18px,0) rotate(${direction * 13}deg) scale(.97)`;
    const exitTime = Math.round(duration * (Math.abs(velocity) > .5 ? .34 : .42));
    let outgoing;
    let returning;
    try {
      departing.dataset.tossing = 'out';
      outgoing = departing.animate(
        [{ transform:start },{ transform:flight }],
        { duration:exitTime,easing,fill:'both' }
      );
      departing.style.removeProperty('transform');
      renderStack(next, false);
      await outgoing.finished;
      departing.dataset.tossing = 'return';
      const style = getComputedStyle(departing);
      const landing = `translate3d(${style.getPropertyValue('--px')},${style.getPropertyValue('--py')},0) rotate(${style.getPropertyValue('--rot')}) scale(${style.getPropertyValue('--scale')})`;
      returning = departing.animate(
        [{ transform:flight,opacity:1 },{ transform:landing,opacity:.81 }],
        { duration:duration - exitTime,easing,fill:'both' }
      );
      outgoing.cancel();
      await returning.finished;
    } catch {
      // Commit the new order even when an in-flight animation gets cancelled.
    } finally {
      departing.removeAttribute('data-tossing');
      outgoing?.cancel();
      returning?.cancel();
      renderStack(next);
      stack.removeAttribute('aria-busy');
      isSwapping = false;
      if (queuedTech !== null) {
        const selected = queuedTech;
        queuedTech = null;
        selectTech(selected);
      }
    }
  }

  connectDrag(stackHit, distance => {
    stackCards[stackIndex].style.transform = dragPose(distance);
  }, (direction, distance, velocity) => {
    if (direction) swap(direction, distance, velocity);
    else stackCards[stackIndex].style.removeProperty('transform');
  }, () => !isSwapping);
  stackHit.addEventListener('click', event => {
    if (!event.target.closest('[data-flow-node]')) swap(1);
  });
  stack.querySelector('.pf-stack-prev').addEventListener('click', () => swap(-1));
  stack.querySelector('.pf-stack-next').addEventListener('click', () => swap(1));
  stack.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    swap(event.key === 'ArrowRight' ? 1 : -1);
  });
  renderStack(0);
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
