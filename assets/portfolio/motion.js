// One lifecycle for all native dialogs. Keep the top layer until the exit finishes.
const portfolioMotion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const triggers = new WeakMap();
  const dialogs = [...document.querySelectorAll('dialog')];

  function open(dialog, trigger) {
    if (dialog.open) return;
    triggers.set(dialog, trigger || document.activeElement);
    delete dialog.dataset.leaving;
    window.scrollTo({top:scrollY,behavior:'instant'});
    root.classList.add('modal-open');
    dialog.showModal();
    dialog.querySelector('.modal-close').focus({preventScroll:true});
  }
  function dismiss(dialog) {
    if (!dialog.open || dialog.dataset.leaving) return;
    dialog.querySelectorAll('video').forEach(v => v.pause());
    dialog.dataset.leaving = 'true';
    const finish = () => {
      if (!dialog.open || !dialog.dataset.leaving) return;
      dialog.close();
      if (!document.querySelector('dialog[open]')) root.classList.remove('modal-open');
      triggers.get(dialog)?.focus({preventScroll:true});
      triggers.delete(dialog);
    };
    if (reduce.matches) return finish();
    const exit = dialog.getAnimations().find(a => a.animationName === 'modal-exit');
    if (!exit) return finish();
    exit.finished.then(finish, finish);
  }
  for (const dialog of dialogs) {
    const close = dialog.querySelector('.modal-close');
    close.autofocus = true;
    close.addEventListener('click', () => dismiss(dialog));
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      dismiss(dialog);
    });
    const outside = event => {
      if (event.target !== dialog) return false;
      const {left,right,top,bottom} = dialog.getBoundingClientRect();
      return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
    };
    let onShade = false;
    dialog.addEventListener('pointerdown', e => { onShade = outside(e); });
    dialog.addEventListener('click', e => {
      if (onShade && outside(e)) dismiss(dialog);
      onShade = false;
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      delete dialog.dataset.leaving;
      if (!document.querySelector('dialog[open]')) root.classList.remove('modal-open');
    });
  }

  // Leave the PDF download action intact. The preview uses a rendering of that same PDF.
  const resume = document.getElementById('resume-preview');
  const box = document.getElementById('lightbox');
  const original = document.getElementById('pf-lightbox-original');
  for (const a of document.querySelectorAll('[data-resume-download]')) {
    a.setAttribute('aria-haspopup','dialog');
    a.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      open(resume,a);
    });
  }
  function zoomSurface(dialog,viewport,img) {
    const reset = () => {
      dialog.classList.remove('detail-zoom');
      img.style.removeProperty('--magnification');
      viewport.scrollTo({left:0, top:0, behavior:'instant'});
      if (dialog === box) original.removeAttribute('aria-pressed');
    };
    const allowed = () => dialog === resume || dialog.classList.contains('is-rewrite');
    function toggle(event) {
      if (!allowed()) return;
      event.preventDefault();
      if (dialog.classList.contains('detail-zoom')) return reset();
      const {left,top,width,height} = img.getBoundingClientRect();
      if (!width || !height) return;
      const onImage = event.target === img;
      const x = onImage ? event.clientX-left : width/2;
      const y = onImage ? event.clientY-top : height/2;
      const scale = Math.max(1.6,Math.min(img.naturalWidth/width,4));
      img.style.setProperty('--magnification',scale);
      dialog.classList.add('detail-zoom');
      if (dialog === box) original.setAttribute('aria-pressed','true');
      viewport.scrollTo({left:x*scale-viewport.clientWidth/2,top:y*scale-viewport.clientHeight/2,behavior:'instant'});
    }
    img.addEventListener('click',toggle);
    viewport.addEventListener('keydown',e => {
      if (e.target === viewport && (e.key === 'Enter' || e.key === ' ')) toggle(e);
    });
    if (dialog === box) {
      original.addEventListener('click',toggle);
      original.addEventListener('keydown',e => {
        if (e.key === 'Enter' || e.key === ' ') toggle(e);
      });
    }
    dialog.addEventListener('close',() => { if (!dialog.open) reset(); });
  }
  zoomSurface(resume,resume.querySelector('.resume-viewport'),resume.querySelector('img'));
  zoomSurface(box,box.querySelector('#proof-viewport'),box.querySelector('img'));

  // Delegate blank areas to the existing actions, retaining keyboard and native video controls.
  for (const card of document.querySelectorAll('.studio-plan-node,.studio-audience-note,.kb-detail,.kb-note')) {
    const action = card.querySelector('[data-lightbox],[data-kb-review],summary');
    if (!action) continue;
    card.classList.add('action-card');
    card.addEventListener('click', event => {
      if (event.target.closest('a,button,video,details,input,[data-tip]') || !getSelection().isCollapsed) return;
      action.focus({preventScroll:true});
      action.click();
    });
  }

  if (!reduce.matches && 'IntersectionObserver' in window) {
    const selector = [
      '.pf-head', '.pf-metrics > article', '.pf-accounts > article', '.pf-marquee',
      '.pf-showcase-stage', '.pf-carousel-caption', '.pf-carousel-actions',
      '.pf-workflow-step > header', '.studio-viz-head', '.studio-chart-split > div',
      '.studio-audience-note', '.studio-plan-node', '.studio-funnel > div',
      '.kb-source > div:first-child', '.kb-proofs button', '.kb-tabs', '.kb-item',
      '.kb-detail', '.kb-note', '.kb-edit > *', '.contact-inner > *', 'footer.shell'
    ].join(',');
    const targets = [...document.querySelectorAll(selector)];
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting || e.intersectionRatio < .12) continue;
        observer.unobserve(e.target);
        e.target.dataset.enter = 'visible';
      }
    }, {threshold:.12});
    for (const item of targets) {
      item.dataset.enter = 'waiting';
      observer.observe(item);
    }
    reduce.addEventListener('change', () => {
      observer.disconnect();
      targets.forEach(el => delete el.dataset.enter);
    }, {once:true});

    // Keep the final text and its width in place. Move a prebuilt strip instead of reflowing digits.
    const running = new Map();
    const counters = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        if (!isIntersecting) {
          running.get(target)?.finish();
          continue;
        }
        if (running.has(target)) continue;
        const goal = Number(target.dataset.countTarget);
        const strip = document.createElement('span');
        strip.setAttribute('aria-hidden','true');
        strip.dataset.numbers = Array.from({length:goal+1},(_,i) => i).join('\n');
        target.append(strip);
        target.classList.add('counting');
        // Inverse easeOutCubic timestamps, holding each whole number until the next one.
        const frames = Array.from({length:goal+1},(_,i) => ({
          offset:1-Math.cbrt(1-i/goal), transform:'translateY(-'+i*100+'%)', easing:'steps(1,end)'
        }));
        const animation = strip.animate(frames,{duration:750,fill:'forwards'});
        running.set(target,animation);
        const done = () => {
          counters.unobserve(target);
          target.classList.remove('counting');
          strip.remove();
          running.delete(target);
        };
        animation.finished.then(done,done);
      }
    },{threshold:0});
    document.querySelectorAll('[data-count-target]').forEach(el => counters.observe(el));
    const finishCounts = () => running.forEach(a => a.finish());
    document.addEventListener('visibilitychange', () => { if (document.hidden) finishCounts(); });
    reduce.addEventListener('change', () => { counters.disconnect();finishCounts(); },{once:true});
  }
  return {open};
})();
