const guide = document.querySelector('#blender-posting-guide');
const video = guide.querySelector('video');

guide.addEventListener('toggle', () => {
  if (!guide.open) video.pause();
});
