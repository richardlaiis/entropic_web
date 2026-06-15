let nodes = [];
let numNodes;
let baseConnectionDistance = 120;
let maxConnections = 4; 
let glitchSound; 
let ripples = []; 

let clickCount = 0; 
// 1. 將最大點擊次數修改為 7 次
const MAX_CLICKS = 7; 

function setup() {
  numNodes = floor((windowWidth * windowHeight) / 12000);
  numNodes = constrain(numNodes, 40, 250);
  
  createCanvas(windowWidth, windowHeight);
  
  glitchSound = new p5.Noise('brown');
  glitchSound.amp(0); 
  glitchSound.start();
  
  for (let i = 0; i < numNodes; i++) {
    nodes.push({
      id: i, 
      x: random(width),
      y: random(height),
      baseVx: random(-0.4, 0.4), 
      baseVy: random(-0.4, 0.4),
      infected: false,
      neighbors: [],     
      localIntensity: 0,
      clickBoost: 0 // 新增：紀錄該節點受到額外點擊刺激的強度
    });
  }
}

function draw() {
  let infectedCount = countInfected();
  let infectionRatio = infectedCount / numNodes;

  let effectiveClick = min(clickCount, MAX_CLICKS);

  let baseCurrentDist = min(baseConnectionDistance + effectiveClick * 15, 300);
  let jitterAmp = 1 + effectiveClick * 0.8;         
  let edgeGlitchAmp = 10 + effectiveClick * 3;      
  let chromaOffset = 3 + effectiveClick * 1.5;      

  if (infectionRatio > 0.3 && random() < infectionRatio) {
    background(random(40, 60), 0, random(0, 15), 80);
  } else {
    background(15, 50);
  }

  // 繪製衝擊波
  for (let i = ripples.length - 1; i >= 0; i--) {
    let rpl = ripples[i];
    noFill();
    
    if (rpl.isNumb) {
      strokeWeight(1);
      stroke(150, rpl.alpha); 
      circle(rpl.x, rpl.y, rpl.r);
      rpl.r += 4;         
      rpl.alpha -= 15;    
    } else {
      strokeWeight(random(1.5, 3 + effectiveClick * 0.5)); 
      stroke(255, 0, 0, rpl.alpha);
      circle(rpl.x - 3, rpl.y, rpl.r);
      stroke(0, 255, 255, rpl.alpha);
      circle(rpl.x + 3, rpl.y, rpl.r);
      stroke(255, rpl.alpha);
      circle(rpl.x, rpl.y, rpl.r);

      rpl.r += 12 + effectiveClick * 0.5; 
      rpl.alpha -= 8;   
    }
    
    if (rpl.alpha <= 0) ripples.splice(i, 1);
  }

  // ==========================================
  // 更新座標與套用局部力場
  // ==========================================
  for (let i = 0; i < nodes.length; i++) {
    let n = nodes[i];
    
    let moveX = n.baseVx;
    let moveY = n.baseVy;

    // 滑鼠排斥力 (只推開游標附近的節點)
    let dMouse = dist(mouseX, mouseY, n.x, n.y);
    if (dMouse < 150) {
      let angle = atan2(n.y - mouseY, n.x - mouseX);
      let pushForce = map(dMouse, 0, 150, 2, 0); 
      moveX += cos(angle) * pushForce;
      moveY += sin(angle) * pushForce;
    }

    if (n.infected) {
      // 局部強度也會疊加微震
      let finalJitter = jitterAmp + n.localIntensity * 0.5;
      n.x += moveX + random(-finalJitter, finalJitter);
      n.y += moveY + random(-finalJitter, finalJitter);
    } else {
      n.x += moveX;
      n.y += moveY;
    }

    // 邊界無縫穿透
    if (n.x < -10) n.x = width + 10;
    if (n.x > width + 10) n.x = -10;
    if (n.y < -10) n.y = height + 10;
    if (n.y > height + 10) n.y = -10;
  }

  // ==========================================
  // 尋找鄰居與注意力連線聚焦
  // ==========================================
  for (let i = 0; i < nodes.length; i++) {
    let n = nodes[i];
    n.neighbors = []; 
    let potentialNeighbors = [];
    
    let dMouse = dist(mouseX, mouseY, n.x, n.y);
    let myConnectionDist = baseCurrentDist;
    // 游標附近的節點暫時延長連線距離
    if (dMouse < 200) {
      myConnectionDist += map(dMouse, 0, 200, 60, 0); 
    }

    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      let d = dist(n.x, n.y, nodes[j].x, nodes[j].y);
      if (d < myConnectionDist) {
        potentialNeighbors.push({ node: nodes[j], dist: d });
      }
    }

    potentialNeighbors.sort((a, b) => a.dist - b.dist);
    let edgeCount = min(maxConnections, potentialNeighbors.length);
    for (let k = 0; k < edgeCount; k++) {
      n.neighbors.push(potentialNeighbors[k].node);
    }

    // 將 clickBoost（點擊刺激）疊加進局部的混亂強度中
    let infectedNeighborsCount = n.neighbors.filter(nb => nb.infected).length;
    n.localIntensity = n.infected ? (1 + infectedNeighborsCount * 1.5 + n.clickBoost) : 0;
  }

  // ==========================================
  // 繪製網路連線
  // ==========================================
  let drawnEdges = new Set();
  
  for (let i = 0; i < nodes.length; i++) {
    let n = nodes[i];

    for (let j = 0; j < n.neighbors.length; j++) {
      let neighbor = n.neighbors[j];

      let currentInfectionRate = min(0.05 + effectiveClick * 0.005, 0.3);
      if (n.infected && !neighbor.infected && random() < currentInfectionRate) {
        neighbor.infected = true;
      } else if (!n.infected && neighbor.infected && random() < currentInfectionRate) {
        n.infected = true;
      }

      let edgeId = n.id < neighbor.id ? `${n.id}-${neighbor.id}` : `${neighbor.id}-${n.id}`;
      if (drawnEdges.has(edgeId)) continue;
      drawnEdges.add(edgeId);

      if (n.infected && neighbor.infected) {
        stroke(255, 50, 50, 160);
        strokeWeight(random(0.5, 1.5 + effectiveClick * 0.15)); 
        
        let combinedIntensity = n.localIntensity + neighbor.localIntensity;
        
        if (random() < 0.15) {
          let finalEdgeGlitch = edgeGlitchAmp + combinedIntensity * 1.5;
          let midX = (n.x + neighbor.x) / 2 + random(-finalEdgeGlitch, finalEdgeGlitch);
          let midY = (n.y + neighbor.y) / 2 + random(-finalEdgeGlitch, finalEdgeGlitch);
          line(n.x, n.y, midX, midY);
          line(midX, midY, neighbor.x, neighbor.y);
        } else {
          line(n.x, n.y, neighbor.x, neighbor.y);
        }
      } else {
        stroke(100, 200, 255, 50);
        strokeWeight(1);
        line(n.x, n.y, neighbor.x, neighbor.y);
      }
    }
  }

  // 繪製節點本身
  for (let i = 0; i < nodes.length; i++) {
    let n = nodes[i];
    if (n.infected) {
      noStroke();
      let finalChroma = chromaOffset + n.localIntensity * 0.4;
      
      fill(255, 0, 0, 200);
      circle(n.x - finalChroma, n.y + random(-2, 2), random(4, 7 + effectiveClick * 0.5));
      fill(0, 255, 255, 200);
      circle(n.x + finalChroma, n.y + random(-2, 2), random(4, 7 + effectiveClick * 0.5));
      fill(255);
      circle(n.x, n.y, 4 + effectiveClick * 0.2); 
    } else {
      noStroke();
      fill(100, 200, 255);
      circle(n.x, n.y, 4);
    }
  }

  // 全局畫面撕裂與音效爆發
  if (infectionRatio > 0.2 && random() < infectionRatio * 1.2) {
    let sliceY = random(height);
    let sliceHeight = random(10, 50 + effectiveClick * 2);
    let sliceOffset = random(-40 - effectiveClick * 3, 40 + effectiveClick * 3); 
    
    let slice = get(0, sliceY, width, sliceHeight);
    image(slice, sliceOffset, sliceY);
    
    fill(0, random(50, 150));
    rect(0, sliceY + random(-5, 5), width, random(2, 6));

    glitchSound.amp(random(0.3, 0.6), 0.02); 
  } else {
    let baseNoise = map(infectionRatio, 0, 1, 0, min(0.15 + effectiveClick * 0.015, 0.4));
    glitchSound.amp(baseNoise, 0.1);
  }
}

function mousePressed() {
  userStartAudio(); 
  
  clickCount++;
  
  let isSystemDestroyed = clickCount > MAX_CLICKS;

  ripples.push({
    x: mouseX, 
    y: mouseY, 
    r: 0,       
    alpha: 255,
    isNumb: isSystemDestroyed
  });

  // 如果點擊次數超過上限，產生麻木波紋後直接終止，不影響節點
  if (isSystemDestroyed) return;

  let closestNode = null;
  let recordDist = Infinity;
  
  for (let i = 0; i < nodes.length; i++) {
    let d = dist(mouseX, mouseY, nodes[i].x, nodes[i].y);
    
    // 尋找最近的節點進行初始感染
    if (d < recordDist) {
      recordDist = d;
      closestNode = nodes[i];
    }
    
    // 2. 當點擊在已經感染的節點附近（半徑 150 像素內），大幅提升其 Glitch 與震動強度
    if (d < 150 && nodes[i].infected) {
      nodes[i].clickBoost += 2; 
    }
  }
  
  // 針對原本未感染的節點進行初次感染
  if (closestNode && recordDist < 100 && !closestNode.infected) {
    closestNode.infected = true;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  numNodes = floor((windowWidth * windowHeight) / 12000);
  numNodes = constrain(numNodes, 40, 250);
}

function countInfected() {
  return nodes.filter(n => n.infected).length;
}