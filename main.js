// main.js
window.onload = () => {
  const cameraEl = document.querySelector('[gps-new-camera]');
  const sceneEl = document.querySelector('a-scene');
  const walkedPathEl = document.getElementById('walkedPath');
  const minimapPolyline = document.getElementById('minimap-line');
  const deviceStatusEl = document.getElementById('device-status');

  // Array to store AR world coordinates (THREE.Vector3) of our walked path
  const pathPoints = [];
  // Reference GPS coordinate (first reading)
  let refLat = null, refLon = null;
  let lastPoint = null;
  
  // Earth radius in meters (used for conversion)
  const R = 6378137;
  
  // Conversion function: from current (lat,lon) relative to reference ==> meters (x, 0, z)
  function latLonToARCoords(lat, lon) {
    const deltaLat = lat - refLat;
    const deltaLon = lon - refLon;
    const x = deltaLon * Math.PI / 180 * R * Math.cos(refLat * Math.PI / 180);
    // In AR.js, increasing latitude (north) is typically shown as moving forward (negative z)
    const z = -deltaLat * Math.PI / 180 * R;
    return new THREE.Vector3(x, 0, z);
  }
  
  // Update (or create) the AR path line using THREE.Line
  function updateARPath() {
    if (pathPoints.length < 2) return; // need at least 2 points to draw a line.
    
    if (walkedPathEl.line) {
      walkedPathEl.line.geometry.setFromPoints(pathPoints);
      walkedPathEl.line.geometry.attributes.position.needsUpdate = true;
    } else {
      const material = new THREE.LineBasicMaterial({ color: 0x00ff00 });
      const geometry = new THREE.BufferGeometry().setFromPoints(pathPoints);
      const line = new THREE.Line(geometry, material);
      // Raise the trail slightly above the ground to avoid z-fighting
      line.position.y = 0.02;
      walkedPathEl.setObject3D('line', line);
      walkedPathEl.line = line;
    }
  }
  
  // Update the minimap polyline based on pathPoints.
  function updateMinimap() {
    const scale = 0.05; // scaling factor for minimap (meters to SVG units)
    const offset = 150; // centering offset for 300x300 SVG
    let pointsAttr = "";
    
    pathPoints.forEach(point => {
      let x = point.x * scale;
      let y = point.z * scale;
      // Invert y so that north is up in the minimap
      y = -y;
      pointsAttr += (x + offset) + "," + (y + offset) + " ";
    });
    minimapPolyline.setAttribute("points", pointsAttr.trim());
  }
  
  // Update device status info in the overlay
  function updateDeviceStatus(info) {
    deviceStatusEl.textContent = info;
  }
  
  // Check for basic sensor support
  if (typeof window.DeviceOrientationEvent === 'undefined') {
    updateDeviceStatus('Device Orientation API not supported!');
  } else {
    updateDeviceStatus('Device Orientation is supported. Awaiting data...');
  }
  
  // Listen for GPS updates from AR.js.
  cameraEl.addEventListener("gps-camera-update-position", (e) => {
    const { latitude, longitude } = e.detail.position;
    // Update device status with GPS info.
    updateDeviceStatus(`GPS: lat ${latitude.toFixed(5)}, lon ${longitude.toFixed(5)}`);
    
    // Set the reference coordinate on the first update.
    if (refLat === null || refLon === null) {
      refLat = latitude;
      refLon = longitude;
      console.log("Reference coordinates set to:", refLat, refLon);
    }
    
    // Convert current GPS coordinates to AR world coordinates.
    const currentPoint = latLonToARCoords(latitude, longitude);
    
    // Only add the point if the distance from the last recorded point is significant (e.g., > 2 meters)
    if (!lastPoint || currentPoint.distanceTo(lastPoint) > 2) {
      pathPoints.push(currentPoint);
      lastPoint = currentPoint;
      updateARPath();
      updateMinimap();
    }
  });

  // Add a grid helper to visualize the ground when the phone looks down.
  function addGridHelper() {
    const gridHelper = new THREE.GridHelper(200, 20, 0x888888, 0x444444);
    gridHelper.position.y = 0.01; // slight offset to avoid z-fighting
    sceneEl.object3D.add(gridHelper);
  }
  
  addGridHelper();

  // Update AR trail visibility based on device orientation.
  window.addEventListener("deviceorientation", (event) => {
    const beta = event.beta;
    // Update device status with orientation info.
    updateDeviceStatus(`GPS: ${deviceStatusEl.textContent.split(' | ')[0]} | Orientation (beta): ${beta ? beta.toFixed(1) : 'N/A'}`);

    // Show the path if device is tilted downward more than 60°
    if (walkedPathEl.object3D) {
      if (beta !== null && beta > 60) {
        walkedPathEl.object3D.visible = true;
      } else {
        walkedPathEl.object3D.visible = false;
      }
    }
  });
};