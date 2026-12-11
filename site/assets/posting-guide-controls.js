const guide = document.querySelector('#blender-posting-guide');
const player = guide.querySelector('.posting-guide-player');
const video = player.querySelector('video');
const controls = player.querySelector('.posting-guide-controls');
const quality = controls.querySelector('[data-video-quality]');
const speed = controls.querySelector('[data-video-speed]');
const fullscreen = controls.querySelector('[data-video-fullscreen]');
const pip = controls.querySelector('[data-video-pip]');
const status = player.querySelector('.posting-guide-status');
const sources = new Map([...video.querySelectorAll('source')].map(source =>
  [source.dataset.quality, source.src],
));

let pendingPlayback;
let activeQuality = quality.value;

function showStatus(message = '') {
  status.textContent = message;
  status.hidden = !message;
}

function seekTo(time) {
  video.currentTime = Math.min(Math.max(0, time), video.duration);
}

for (const button of controls.querySelectorAll('[data-video-seek]')) {
  button.addEventListener('click', () => {
    const offset = Number(button.dataset.videoSeek);
    if (pendingPlayback) {
      pendingPlayback.time = Math.max(0, pendingPlayback.time + offset);
    } else if (Number.isFinite(video.duration)) {
      seekTo(video.currentTime + offset);
    } else {
      pendingPlayback = { time: Math.max(0, offset), resume: false };
      video.preload = 'metadata';
      video.load();
    }
  });
}

quality.addEventListener('change', () => {
  const source = sources.get(quality.value);
  if (!source || quality.value === activeQuality) return;

  pendingPlayback ??= { time: video.currentTime, resume: !video.paused };
  pendingPlayback.rate ??= video.playbackRate;
  pendingPlayback.source = source;
  activeQuality = quality.value;
  showStatus();
  video.preload = 'metadata';
  video.src = source;
});

speed.addEventListener('change', () => {
  const rate = Number(speed.value);
  if (pendingPlayback) pendingPlayback.rate = rate;
  video.defaultPlaybackRate = rate;
  video.playbackRate = rate;
});

video.addEventListener('ratechange', () => {
  const rate = String(pendingPlayback?.rate ?? video.playbackRate);
  if ([...speed.options].some(option => option.value === rate)) speed.value = rate;
});

function fullscreenActive() {
  return document.fullscreenElement === player
    || document.fullscreenElement === video
    || video.webkitDisplayingFullscreen === true;
}

function pipActive() {
  return document.pictureInPictureElement === video
    || video.webkitPresentationMode === 'picture-in-picture';
}

function nativePipSupported() {
  return typeof video.webkitSetPresentationMode === 'function'
    && (video.readyState === 0 || video.webkitSupportsPresentationMode?.('picture-in-picture'));
}

function updateModes() {
  fullscreen.hidden = !(document.fullscreenEnabled && player.requestFullscreen)
    && typeof video.webkitEnterFullscreen !== 'function';
  fullscreen.textContent = fullscreenActive() ? '全画面を終了' : '全画面';
  pip.hidden = !(document.pictureInPictureEnabled && video.requestPictureInPicture)
    && !nativePipSupported();
  pip.textContent = pipActive() ? 'ピクチャインピクチャを終了' : 'ピクチャインピクチャ';
}

video.addEventListener('loadedmetadata', () => {
  updateModes();
  if (!pendingPlayback || (pendingPlayback.source && video.currentSrc !== pendingPlayback.source)) return;

  const playback = pendingPlayback;
  pendingPlayback = undefined;
  seekTo(playback.time);
  if (playback.rate !== undefined) video.playbackRate = playback.rate;
  if (playback.resume && guide.open) {
    video.play().catch(() => showStatus('再生ボタンで続きを再生してください。'));
  }
});

video.addEventListener('error', () => {
  showStatus('動画を読み込めませんでした。画質を切り替えて再度お試しください。');
});

fullscreen.addEventListener('click', async () => {
  showStatus();
  try {
    if (document.fullscreenElement === player || document.fullscreenElement === video) {
      await document.exitFullscreen();
    } else if (video.webkitDisplayingFullscreen) {
      video.webkitExitFullscreen();
    } else if (document.fullscreenEnabled && player.requestFullscreen) {
      await player.requestFullscreen();
    } else {
      if (!video.readyState) await video.play();
      video.webkitEnterFullscreen();
    }
  } catch {
    showStatus('全画面に切り替えられませんでした。');
  }
});

async function exitPip() {
  if (document.pictureInPictureElement === video) {
    await document.exitPictureInPicture();
  } else if (video.webkitPresentationMode === 'picture-in-picture') {
    video.webkitSetPresentationMode('inline');
  }
}

pip.addEventListener('click', async () => {
  showStatus();
  try {
    if (pipActive()) {
      await exitPip();
    } else {
      if (!video.readyState) await video.play();
      if (document.pictureInPictureEnabled && video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      } else {
        video.webkitSetPresentationMode('picture-in-picture');
      }
    }
  } catch {
    showStatus('ピクチャインピクチャを開けませんでした。再生中にもう一度お試しください。');
  }
});

document.addEventListener('fullscreenchange', updateModes);
for (const event of ['enterpictureinpicture', 'leavepictureinpicture',
  'webkitpresentationmodechanged', 'webkitbeginfullscreen', 'webkitendfullscreen']) {
  video.addEventListener(event, updateModes);
}

guide.addEventListener('toggle', () => {
  if (guide.open) return;

  if (pendingPlayback) pendingPlayback.resume = false;
  video.pause();
  exitPip().catch(updateModes);
});

updateModes();
controls.hidden = false;
