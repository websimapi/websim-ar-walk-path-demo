// main.js
window.onload = () => {
  const cameraEl = document.querySelector('[gps-new-camera]');
  const sceneEl = document.querySelector('a-scene');
  const walkedPathEl = document.getElementById('walkedPath');
  const minimapPolyline = document.getElementById('minimap-line');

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
    // Convert degrees to radians and then to meters.
    const x = deltaLon * Math.PI/180 * R * Math.cos(refLat * Math.PI/180);
    // In AR.js, increasing latitude (north) is typically shown as moving forward (negative z)
    const z = -deltaLat * Math.PI/180 * R;
    return new THREE.Vector3(x, 0, z);
  }
  
  // Update (or create) the AR path line using THREE.Line
  function updateARPath() {
    if (pathPoints.length < 2) return; // need at least 2 points to draw a line.
    
    // If a line object already exists, update its geometry
    if (walkedPathEl.line) {
      walkedPathEl.line.geometry.setFromPoints(pathPoints);
      walkedPathEl.line.geometry.attributes.position.needsUpdate = true;
    } else {
      // Create line material and geometry from the points
      const material = new THREE.LineBasicMaterial({ color: 0x00ff00 });
      const geometry = new THREE.BufferGeometry().setFromPoints(pathPoints);
      const line = new THREE.Line(geometry, material);
      // Ensure the trail sits just above the ground slightly to avoid z-fighting
      line.position.y = 0.02;
      walkedPathEl.setObject3D('line', line);
      walkedPathEl.line = line; // store reference for updates
    }
  }
  
  // Update the minimap polyline based on pathPoints.
  function updateMinimap() {
    // Define a scaling factor for the minimap (meters to SVG units)
    const scale = 0.05; // adjust as necessary
    // Offset to center the path in the 300x300 SVG
    const offset = 150;
    let pointsAttr = "";
    
    pathPoints.forEach(point => {
      // For minimap, x is x coordinate and y uses the z coordinate.
      let x = point.x * scale;
      let y = point.z * scale;
      // Invert y so that north is up.
      y = -y;
      pointsAttr += (x + offset) + "," + (y + offset) + " ";
    });
    minimapPolyline.setAttribute("points", pointsAttr.trim());
  }
  
  // Listen for GPS updates from AR.js.
  cameraEl.addEventListener("gps-camera-update-position", (e) => {
    const { latitude, longitude } = e.detail.position;
    
    // Set reference point on first update.
    if (refLat === null || refLon === null) {
      refLat = latitude;
      refLon = longitude;
    }
    
    // Convert the current GPS position to AR world coordinates.
    const currentPoint = latLonToARCoords(latitude, longitude);
    
    // Only add the point if the distance from the last recorded point is greater than a threshold (e.g., 2 meters)
    if (!lastPoint || currentPoint.distanceTo(lastPoint) > 2) {
      pathPoints.push(currentPoint);
      lastPoint = currentPoint;
      updateARPath();
      updateMinimap();
    }
  });

  // Add a grid helper to visualize the ground when the phone looks down.
  function addGridHelper() {
    // Create a grid helper (size 200 units with 20 divisions)
    const gridHelper = new THREE.GridHelper(200, 20, 0x888888, 0x444444);
    gridHelper.position.y = 0.01; // Slight offset to avoid z-fighting with the ground
    sceneEl.object3D.add(gridHelper);
  }
  
  addGridHelper();

  // Device orientation listener to adjust visibility of the AR path trail.
  // When the device is tilted downward (beta > 50°), show the trail.
  window.addEventListener("deviceorientation", (event) => {
    // event.beta is the pitch angle in degrees.
    // When beta is close to 90, the device is pointed straight down.
    if (walkedPathEl.object3D) {
      if (event.beta > 50) {
        walkedPathEl.object3D.visible = true;
      } else {
        walkedPathEl.object3D.visible = false;
      }
    }
  });
};