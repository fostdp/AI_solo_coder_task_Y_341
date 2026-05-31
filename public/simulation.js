const canvas = document.getElementById('simulationCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    const container = canvas.parentElement;
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    canvas.width = rect.width * dpr;
    canvas.height = 600 * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = '600px';
    
    ctx.scale(dpr, dpr);
    canvas.displayWidth = rect.width;
    canvas.displayHeight = 600;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

const physics = new AncientAgriculturePhysics();
const curveChart = new EfficiencyCurveChart('curveCanvas');
const FAN_POSITION_X = 140;

let particles = [];
let particleTrails = [];
let groundParticles = [];
let isSimulating = false;
let animationId = null;
let fanPower = 50;
let throwHeight = 50;
let currentTool = null;
let ancientTools = [];

const fanPowerSlider = document.getElementById('fanPower');
const throwHeightSlider = document.getElementById('throwHeight');
const fanPowerValue = document.getElementById('fanPowerValue');
const throwHeightValue = document.getElementById('throwHeightValue');
const startBtn = document.getElementById('startBtn');
const saveBtn = document.getElementById('saveBtn');
const clearBtn = document.getElementById('clearBtn');
const analysisBtn = document.getElementById('analysisBtn');

fanPowerSlider.addEventListener('input', (e) => {
    fanPower = parseInt(e.target.value);
    fanPowerValue.textContent = fanPower;
    updatePrediction();
    curveChart.setCurrentFanPower(fanPower);
});

throwHeightSlider.addEventListener('input', (e) => {
    throwHeight = parseInt(e.target.value);
    throwHeightValue.textContent = throwHeight;
    updatePrediction();
});

startBtn.addEventListener('click', () => {
    if (!isSimulating) {
        isSimulating = true;
        particles = [];
        particleTrails = [];
        groundParticles = [];
        spawnParticles();
        animate();
        startBtn.textContent = '⏹️ 停止';
    } else {
        isSimulating = false;
        if (animationId) {
            cancelAnimationFrame(animationId);
        }
        startBtn.textContent = '▶️ 开始抛洒';
    }
});

clearBtn.addEventListener('click', () => {
    isSimulating = false;
    if (animationId) {
        cancelAnimationFrame(animationId);
    }
    particles = [];
    particleTrails = [];
    groundParticles = [];
    startBtn.textContent = '▶️ 开始抛洒';
    
    document.getElementById('totalGrains').textContent = '0';
    document.getElementById('cleanGrains').textContent = '0';
    document.getElementById('efficiency').textContent = '0%';
    document.getElementById('lossRate').textContent = '0%';
    document.getElementById('chaffRemoved').textContent = '0';
    document.getElementById('lostGrains').textContent = '0';
    
    drawScene();
});

saveBtn.addEventListener('click', async () => {
    const stats = updateStats();
    
    if (stats.totalGrains === 0) {
        alert('请先进行一次模拟！');
        return;
    }

    try {
        const response = await fetch('/api/simulations', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                fan_power: fanPower,
                throw_height: throwHeight,
                total_grains: stats.totalGrains,
                clean_grains: stats.cleanGrains,
                lost_grains: stats.lostGrains,
                chaff_removed: stats.chaffRemoved,
                total_chaff: stats.totalChaff,
                efficiency: stats.efficiency,
                loss_rate: stats.lossRate,
                tool_id: currentTool?.id || 'fan_foot'
            })
        });

        const result = await response.json();
        if (result.success) {
            await fetch('/api/efficiency-curve/record', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fan_power: fanPower,
                    throw_height: throwHeight,
                    efficiency: stats.efficiency,
                    loss_rate: stats.lossRate,
                    tool_id: currentTool?.id || 'fan_foot'
                })
            });

            physics.recordSimulationData(fanPower, throwHeight, stats.efficiency, stats.lossRate);
            
            alert('快照保存成功！ID: ' + result.id);
            loadHistory();
            loadEfficiencyCurveData();
            loadOptimalSettings();
        }
    } catch (error) {
        console.error('保存失败:', error);
        alert('保存失败，请检查服务器连接');
    }
});

analysisBtn.addEventListener('click', async () => {
    try {
        const response = await fetch(`/api/analysis/summary${currentTool ? '?tool_id=' + currentTool.id : ''}`);
        const data = await response.json();
        
        if (data.total_simulations === 0) {
            alert('暂无数据，请先进行几次模拟！');
            return;
        }
        
        let message = `📊 分析报告 (${data.total_simulations}次模拟)\n\n`;
        message += `平均效率: ${data.summary.average_efficiency}%\n`;
        message += `平均损失率: ${data.summary.average_loss_rate}%\n`;
        message += `最佳效率: ${data.summary.best_efficiency}%\n`;
        message += `总处理谷物: ${data.summary.total_grains_processed}颗\n`;
        message += `总去除糠皮: ${data.summary.total_chaff_removed}颗\n`;
        
        if (data.summary.best_settings) {
            message += `\n🏆 最佳设置:\n`;
            message += `  扇动力度: ${data.summary.best_settings.fan_power}%\n`;
            message += `  抛洒高度: ${data.summary.best_settings.throw_height}%\n`;
        }
        
        alert(message);
    } catch (error) {
        console.error('分析失败:', error);
        alert('分析失败，请检查服务器连接');
    }
});

async function updatePrediction() {
    try {
        const response = await fetch(`/api/efficiency-curve/prediction?fan_power=${fanPower}&throw_height=${throwHeight}&tool_id=${currentTool?.id || 'fan_foot'}`);
        const prediction = await response.json();
        
        document.getElementById('predEff').textContent = prediction.predicted_efficiency + '%';
        document.getElementById('predLoss').textContent = prediction.predicted_loss_rate + '%';
    } catch (error) {
        console.log('预测加载失败');
    }
}

function createParticleBatch() {
    const spawnX = 150;
    const spawnY = canvas.displayHeight - 150;
    const batchSize = physics.throwMechanics.calculateBatchSize();
    const chaffRatio = physics.throwMechanics.calculateChaffRatio();
    
    const horizontalOffset = (Math.random() - 0.5) * 40;
    const verticalOffset = (Math.random() - 0.5) * 30;
    
    for (let i = 0; i < batchSize; i++) {
        setTimeout(() => {
            const isChaff = Math.random() < chaffRatio;
            const type = isChaff ? 'chaff' : 'grain';
            
            const particle = physics.createParticle(
                spawnX + horizontalOffset + (Math.random() - 0.5) * 15,
                spawnY + verticalOffset + (Math.random() - 0.5) * 15,
                type,
                throwHeight
            );
            
            particle.trail = [];
            particles.push(particle);
        }, i * 8);
    }
    
    return batchSize;
}

function spawnParticles() {
    const totalGrains = Math.floor(150 + Math.random() * 80);
    let spawnedCount = 0;
    let isPaused = false;
    
    function spawnLoop() {
        if (!isSimulating || spawnedCount >= totalGrains) {
            return;
        }
        
        if (isPaused) {
            if (Math.random() < 0.3) {
                isPaused = false;
            }
            setTimeout(spawnLoop, 100);
            return;
        }
        
        if (Math.random() < physics.throwMechanics.pauseProbability) {
            isPaused = true;
            setTimeout(spawnLoop, 200);
            return;
        }
        
        spawnedCount += createParticleBatch();
        setTimeout(spawnLoop, physics.throwMechanics.calculateNextInterval());
    }
    
    spawnLoop();
}

function updateStats() {
    const totalGrains = particles.filter(p => p.type === 'grain').length;
    const cleanGrains = particles.filter(p => p.type === 'grain' && p.collected).length;
    const lostGrains = particles.filter(p => p.type === 'grain' && p.lost).length;
    const chaffRemoved = particles.filter(p => p.type === 'chaff' && (p.lost || (p.settled && !p.collected))).length;
    const totalChaff = particles.filter(p => p.type === 'chaff').length;

    const efficiency = totalGrains > 0 ? ((cleanGrains / totalGrains) * 100).toFixed(1) : 0;
    const lossRate = totalGrains > 0 ? ((lostGrains / totalGrains) * 100).toFixed(1) : 0;

    document.getElementById('totalGrains').textContent = totalGrains;
    document.getElementById('cleanGrains').textContent = cleanGrains;
    document.getElementById('efficiency').textContent = efficiency + '%';
    document.getElementById('lossRate').textContent = lossRate + '%';
    document.getElementById('chaffRemoved').textContent = chaffRemoved;
    document.getElementById('lostGrains').textContent = lostGrains;

    return {
        totalGrains,
        cleanGrains,
        lostGrains,
        chaffRemoved,
        totalChaff,
        efficiency: parseFloat(efficiency),
        lossRate: parseFloat(lossRate)
    };
}

function animate() {
    ctx.clearRect(0, 0, canvas.displayWidth, canvas.displayHeight);
    
    drawScene();
    
    const toolPhysics = currentTool?.physics || {};
    const windBaseForce = toolPhysics.windBaseForce || physics.aerodynamics.windBaseForce;
    const windDecayRate = toolPhysics.windDecayRate || physics.aerodynamics.windDecayRate;
    
    const originalWindBase = physics.aerodynamics.windBaseForce;
    const originalWindDecay = physics.aerodynamics.windDecayRate;
    physics.aerodynamics.windBaseForce = windBaseForce;
    physics.aerodynamics.windDecayRate = windDecayRate;

    particles.forEach(particle => {
        if (!particle.settled && !particle.collected && !particle.lost) {
            particle.trail.push({ x: particle.x, y: particle.y });
            if (particle.trail.length > 8) {
                particle.trail.shift();
            }
        }
        
        physics.updateParticle(particle, fanPower, FAN_POSITION_X, canvas.displayWidth, canvas.displayHeight);
        drawParticle(particle);
        drawParticleTrail(particle);
        
        if (particle.settled && !particle.groundRecorded) {
            particle.groundRecorded = true;
            groundParticles.push({
                x: particle.x,
                y: particle.y,
                type: particle.type,
                collected: particle.collected,
                lost: particle.lost
            });
        }
    });
    
    physics.aerodynamics.windBaseForce = originalWindBase;
    physics.aerodynamics.windDecayRate = originalWindDecay;

    drawGroundParticles();
    updateStats();

    if (isSimulating) {
        animationId = requestAnimationFrame(animate);
    }
}

function drawParticle(particle) {
    if (particle.type === 'grain') {
        const gradient = ctx.createRadialGradient(
            particle.x - 1, particle.y - 1, 0,
            particle.x, particle.y, particle.radius * 1.2
        );
        gradient.addColorStop(0, '#f5deb3');
        gradient.addColorStop(0.7, '#d4a574');
        gradient.addColorStop(1, '#8b7355');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.ellipse(particle.x, particle.y, particle.radius * 1.2, particle.radius, particle.vx * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6d4c41';
        ctx.lineWidth = 0.5;
        ctx.stroke();
        
        ctx.fillStyle = '#5d4037';
        ctx.beginPath();
        ctx.ellipse(particle.x + 1, particle.y, 1, 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.fillStyle = particle.lost ? 'rgba(149, 165, 166, 0.6)' : '#95a5a6';
        ctx.beginPath();
        ctx.ellipse(particle.x, particle.y, particle.radius * 1.5, particle.radius * 0.5, particle.vx * 5, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#7f8c8d';
        ctx.lineWidth = 0.3;
        ctx.stroke();
    }
}

function drawParticleTrail(particle) {
    if (!particle.trail || particle.trail.length < 2) return;
    
    ctx.strokeStyle = particle.type === 'grain' 
        ? 'rgba(212, 165, 116, 0.3)' 
        : 'rgba(149, 165, 166, 0.3)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    
    ctx.beginPath();
    ctx.moveTo(particle.trail[0].x, particle.trail[0].y);
    
    for (let i = 1; i < particle.trail.length; i++) {
        ctx.globalAlpha = i / particle.trail.length * 0.5;
        ctx.lineTo(particle.trail[i].x, particle.trail[i].y);
    }
    
    ctx.stroke();
    ctx.globalAlpha = 1;
}

function drawGroundParticles() {
    groundParticles.forEach(gp => {
        const color = gp.type === 'grain' 
            ? (gp.collected ? 'rgba(46, 204, 113, 0.8)' : (gp.lost ? 'rgba(231, 76, 60, 0.6)' : 'rgba(212, 165, 116, 0.7)'))
            : 'rgba(149, 165, 166, 0.5)';
        
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y + 2, 3, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawScene() {
    const width = canvas.displayWidth;
    const height = canvas.displayHeight;
    
    const skyGradient = ctx.createLinearGradient(0, 0, 0, height);
    skyGradient.addColorStop(0, '#87CEEB');
    skyGradient.addColorStop(0.6, '#b4e1fa');
    skyGradient.addColorStop(1, '#e8f4f8');
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, width, height);
    
    drawClouds(width, height);
    
    ctx.fillStyle = '#7cb342';
    ctx.beginPath();
    ctx.moveTo(0, height - 50);
    ctx.quadraticCurveTo(width * 0.25, height - 80, width * 0.5, height - 50);
    ctx.quadraticCurveTo(width * 0.75, height - 70, width, height - 50);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(0, height - 50, width, 50);
    
    ctx.fillStyle = '#6d4c41';
    for (let i = 0; i < width; i += 20) {
        ctx.fillRect(i, height - 50, 10, 3);
    }
    
    const fanX = 80;
    const fanY = height - 150;
    drawFan(fanX, fanY);
    
    const windStrength = fanPower / 100;
    drawWindEffect(fanX + 60, fanY, windStrength);
    
    const collectZoneX = width * physics.particleSettlement.collectZoneRatio.start;
    const collectZoneEnd = width * physics.particleSettlement.collectZoneRatio.end;
    
    ctx.fillStyle = 'rgba(46, 204, 113, 0.2)';
    ctx.fillRect(collectZoneX, height - 100, collectZoneEnd - collectZoneX, 50);
    ctx.strokeStyle = '#27ae60';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(collectZoneX, height - 100, collectZoneEnd - collectZoneX, 50);
    ctx.setLineDash([]);
    
    ctx.fillStyle = '#27ae60';
    ctx.font = '14px Microsoft YaHei';
    ctx.textAlign = 'center';
    ctx.fillText('📦 收集区', (collectZoneX + collectZoneEnd) / 2, height - 110);
    
    drawBasket(collectZoneX + (collectZoneEnd - collectZoneX) / 2, height - 55);
    
    ctx.fillStyle = 'rgba(231, 76, 60, 0.1)';
    ctx.fillRect(collectZoneEnd, height - 100, width - collectZoneEnd, 50);
    ctx.fillStyle = '#e74c3c';
    ctx.fillText('❌ 损失区', (collectZoneEnd + width) / 2, height - 110);
    
    const throwerX = 150;
    const throwerY = height - 120;
    drawThrower(throwerX, throwerY);
    
    drawGrainPile(throwerX - 60, height - 55);
}

function drawClouds(width, height) {
    const time = Date.now() / 5000;
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    
    for (let i = 0; i < 5; i++) {
        const x = ((i * 200 + time * 20) % (width + 200)) - 100;
        const y = 50 + i * 30;
        
        ctx.beginPath();
        ctx.arc(x, y, 25, 0, Math.PI * 2);
        ctx.arc(x + 25, y - 10, 20, 0, Math.PI * 2);
        ctx.arc(x + 50, y, 25, 0, Math.PI * 2);
        ctx.arc(x + 25, y + 10, 20, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawFan(x, y) {
    ctx.fillStyle = '#5d4e37';
    ctx.fillRect(x - 25, y + 20, 50, 100);
    
    ctx.fillStyle = '#4a3728';
    ctx.fillRect(x - 30, y + 110, 60, 15);
    
    const frameGradient = ctx.createLinearGradient(x - 60, y, x + 60, y);
    frameGradient.addColorStop(0, '#6d4c41');
    frameGradient.addColorStop(0.5, '#8d6e63');
    frameGradient.addColorStop(1, '#6d4c41');
    ctx.fillStyle = frameGradient;
    
    ctx.beginPath();
    ctx.moveTo(x - 60, y + 120);
    ctx.lineTo(x + 60, y + 120);
    ctx.lineTo(x + 40, y - 60);
    ctx.lineTo(x - 40, y - 60);
    ctx.closePath();
    ctx.fill();
    
    ctx.strokeStyle = '#3e2723';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(x, y - 10);
    
    const rotationSpeed = isSimulating ? Date.now() / 50 * (fanPower / 50) : 0;
    ctx.rotate(rotationSpeed);
    
    const bladeGradient = ctx.createLinearGradient(-10, 0, 10, 0);
    bladeGradient.addColorStop(0, '#d4a574');
    bladeGradient.addColorStop(0.5, '#e8c9a0');
    bladeGradient.addColorStop(1, '#b8956e');
    
    ctx.fillStyle = bladeGradient;
    for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(i * Math.PI / 3);
        
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-15, -30, -8, -55);
        ctx.lineTo(8, -55);
        ctx.quadraticCurveTo(15, -30, 0, 0);
        ctx.closePath();
        ctx.fill();
        
        ctx.strokeStyle = '#8b7355';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.restore();
    }
    
    ctx.restore();

    ctx.fillStyle = '#3e2723';
    ctx.beginPath();
    ctx.arc(x, y - 10, 10, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#5d4037';
    ctx.beginPath();
    ctx.arc(x, y - 10, 6, 0, Math.PI * 2);
    ctx.fill();

    if (currentTool?.id === 'fan_foot') {
        ctx.fillStyle = '#4a3728';
        ctx.fillRect(x + 35, y + 40, 12, 60);
        
        ctx.fillStyle = '#6d4c41';
        ctx.beginPath();
        ctx.arc(x + 41, y + 100, 15, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#3e2723';
        ctx.lineWidth = 2;
        ctx.stroke();
    } else if (currentTool?.id === 'fan_water') {
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(x - 70, y + 60, 30, 50);
        
        ctx.fillStyle = '#4fc3f7';
        ctx.beginPath();
        ctx.arc(x - 55, y + 115, 12, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#0288d1';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

function drawWindEffect(startX, y, strength) {
    if (!isSimulating || strength < 0.1) return;

    const time = Date.now() / 100;
    const windDecayRate = currentTool?.physics?.windDecayRate || physics.aerodynamics.windDecayRate;
    
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 * strength})`;
    ctx.lineWidth = 2;

    for (let i = 0; i < 15; i++) {
        const offsetY = y - 40 + i * 12 + Math.sin(time + i * 0.8) * 8;
        const length = 60 + strength * 250;
        const progress = ((time * 8 + i * 25) % length) / length;
        const currentX = startX + progress * length;
        const decay = Math.exp(-(currentX - startX) * windDecayRate);
        
        ctx.globalAlpha = decay * 0.6;
        
        if (currentX < canvas.displayWidth) {
            ctx.beginPath();
            ctx.moveTo(currentX, offsetY);
            ctx.lineTo(currentX + 25 + strength * 10, offsetY);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(currentX + 25 + strength * 10, offsetY);
            ctx.lineTo(currentX + 15 + strength * 10, offsetY - 5);
            ctx.moveTo(currentX + 25 + strength * 10, offsetY);
            ctx.lineTo(currentX + 15 + strength * 10, offsetY + 5);
            ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;
}

function drawThrower(x, y) {
    ctx.fillStyle = '#5d4e37';
    ctx.fillRect(x - 35, y, 70, 12);
    
    ctx.fillStyle = '#4a3728';
    ctx.fillRect(x - 40, y + 10, 80, 8);
    
    ctx.beginPath();
    ctx.moveTo(x - 35, y);
    ctx.lineTo(x - 55, y + 55);
    ctx.lineTo(x + 55, y + 55);
    ctx.lineTo(x + 35, y);
    ctx.closePath();
    ctx.fillStyle = '#6d4c41';
    ctx.fill();
    ctx.strokeStyle = '#3e2723';
    ctx.lineWidth = 1;
    ctx.stroke();

    const hopperGradient = ctx.createLinearGradient(x - 35, y - 60, x + 35, y);
    hopperGradient.addColorStop(0, '#8d6e63');
    hopperGradient.addColorStop(1, '#6d4c41');
    ctx.fillStyle = hopperGradient;
    
    ctx.beginPath();
    ctx.moveTo(x - 35, y - 60);
    ctx.lineTo(x + 35, y - 60);
    ctx.lineTo(x + 25, y);
    ctx.lineTo(x - 25, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isSimulating) {
        for (let i = 0; i < 8; i++) {
            const px = x - 20 + Math.random() * 40;
            const py = y - 50 + Math.random() * 40;
            const rotation = Math.random() * Math.PI;
            
            ctx.fillStyle = '#d4a574';
            ctx.beginPath();
            ctx.ellipse(px, py, 4, 3, rotation, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        for (let i = 0; i < 6; i++) {
            ctx.fillStyle = '#d4a574';
            ctx.beginPath();
            ctx.ellipse(
                x - 20 + i * 7,
                y - 40 + Math.sin(i) * 6,
                4, 3, 0, 0, Math.PI * 2
            );
            ctx.fill();
        }
    }
}

function drawBasket(x, y) {
    const basketGradient = ctx.createLinearGradient(x - 40, y, x + 40, y + 30);
    basketGradient.addColorStop(0, '#8d6e63');
    basketGradient.addColorStop(0.5, '#a1887f');
    basketGradient.addColorStop(1, '#6d4c41');
    
    ctx.fillStyle = basketGradient;
    ctx.beginPath();
    ctx.moveTo(x - 45, y);
    ctx.lineTo(x + 45, y);
    ctx.lineTo(x + 35, y + 35);
    ctx.lineTo(x - 35, y + 35);
    ctx.closePath();
    ctx.fill();
    
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    ctx.strokeStyle = '#6d4c41';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 40 + i * 20, y + 5);
        ctx.lineTo(x - 30 + i * 18, y + 30);
        ctx.stroke();
    }
    
    const collectedGrains = groundParticles.filter(gp => gp.collected).length;
    if (collectedGrains > 0) {
        for (let i = 0; i < Math.min(collectedGrains, 15); i++) {
            ctx.fillStyle = '#d4a574';
            ctx.beginPath();
            ctx.ellipse(
                x - 25 + Math.random() * 50,
                y + 5 + Math.random() * 20,
                3, 2, Math.random() * Math.PI, 0, Math.PI * 2
            );
            ctx.fill();
        }
    }
}

function drawGrainPile(x, y) {
    const pileGradient = ctx.createRadialGradient(x, y, 0, x, y, 35);
    pileGradient.addColorStop(0, '#d4a574');
    pileGradient.addColorStop(0.7, '#b8956e');
    pileGradient.addColorStop(1, '#8b7355');
    
    ctx.fillStyle = pileGradient;
    ctx.beginPath();
    ctx.ellipse(x, y, 40, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    
    for (let i = 0; i < 10; i++) {
        ctx.fillStyle = Math.random() > 0.7 ? '#95a5a6' : '#d4a574';
        ctx.beginPath();
        ctx.ellipse(
            x - 25 + Math.random() * 50,
            y - 5 + Math.random() * 10,
            3, 2, Math.random() * Math.PI, 0, Math.PI * 2
        );
        ctx.fill();
    }
}

async function loadTools() {
    try {
        const response = await fetch('/api/tools');
        ancientTools = await response.json();
        renderToolSelector();
        
        if (ancientTools.length > 0) {
            selectTool(ancientTools.find(t => t.id === 'fan_foot') || ancientTools[0]);
        }
    } catch (error) {
        console.error('加载农具失败:', error);
    }
}

function renderToolSelector() {
    const container = document.getElementById('toolSelector');
    container.innerHTML = '';
    
    ancientTools.forEach(tool => {
        const card = document.createElement('div');
        card.className = `tool-card ${currentTool?.id === tool.id ? 'active' : ''}`;
        card.innerHTML = `
            <div class="icon">${tool.image}</div>
            <div class="name">${tool.name}</div>
            <div class="period">${tool.period}</div>
        `;
        card.addEventListener('click', () => selectTool(tool));
        container.appendChild(card);
    });
}

function selectTool(tool) {
    currentTool = tool;
    renderToolSelector();
    updateToolInfo();
    updatePrediction();
    loadEfficiencyCurveData();
    loadOptimalSettings();
    
    if (tool.physics?.optimalFanPower) {
        fanPower = tool.physics.optimalFanPower;
        fanPowerSlider.value = fanPower;
        fanPowerValue.textContent = fanPower;
        curveChart.setCurrentFanPower(fanPower);
    }
    
    if (tool.physics?.optimalThrowHeight) {
        throwHeight = tool.physics.optimalThrowHeight;
        throwHeightSlider.value = throwHeight;
        throwHeightValue.textContent = throwHeight;
    }
}

function updateToolInfo() {
    const infoDiv = document.getElementById('toolInfo');
    if (!currentTool) return;
    
    infoDiv.innerHTML = `
        <div class="title">${currentTool.image} ${currentTool.name}</div>
        <div>${currentTool.description}</div>
        <div style="margin-top: 5px;">
            <strong>产地:</strong> ${currentTool.historical.origin}
        </div>
        <div class="quote">${currentTool.historical.culturalNote}</div>
        <div style="margin-top: 5px; font-size: 0.8em; color: #666;">
            最优力度: ${currentTool.physics.optimalFanPower}% | 
            效率系数: ${currentTool.physics.efficiencyMultiplier}x
        </div>
    `;
}

async function loadHistory() {
    try {
        const response = await fetch(`/api/simulations?limit=10${currentTool ? '&tool_id=' + currentTool.id : ''}`);
        const simulations = await response.json();
        
        const historyList = document.getElementById('historyList');
        historyList.innerHTML = '';

        if (simulations.length === 0) {
            historyList.innerHTML = '<div style="color: #999; padding: 10px; text-align: center;">暂无历史记录</div>';
            return;
        }

        simulations.forEach(sim => {
            const item = document.createElement('div');
            item.className = 'history-item';
            const time = new Date(sim.created_at).toLocaleString('zh-CN');
            const chaffRatio = sim.total_chaff > 0 
                ? ((sim.chaff_removed / sim.total_chaff) * 100).toFixed(0) 
                : 0;
            item.innerHTML = `
                <div class="main">#${sim.id} ${sim.tool_name || ''}</div>
                <div class="sub">效率: ${sim.efficiency}% | 损失: ${sim.loss_rate}%</div>
                <div class="sub">风力: ${sim.fan_power}% | 高度: ${sim.throw_height}%</div>
                <div class="sub" style="color: #999;">${time}</div>
            `;
            item.addEventListener('click', () => {
                fanPower = sim.fan_power;
                throwHeight = sim.throw_height;
                fanPowerSlider.value = fanPower;
                throwHeightSlider.value = throwHeight;
                fanPowerValue.textContent = fanPower;
                throwHeightValue.textContent = throwHeight;
                updatePrediction();
                curveChart.setCurrentFanPower(fanPower);
                
                if (sim.tool_id) {
                    const tool = ancientTools.find(t => t.id === sim.tool_id);
                    if (tool) selectTool(tool);
                }
            });
            historyList.appendChild(item);
        });
    } catch (error) {
        console.error('加载历史失败:', error);
    }
}

async function loadEfficiencyCurveData() {
    try {
        const response = await fetch('/api/efficiency-curve');
        const data = await response.json();
        
        const toolId = currentTool?.id || 'fan_foot';
        const filteredEmpirical = data.empirical.filter(d => d.toolId === toolId || !d.toolId);
        
        const theoreticalCurve = [];
        for (let power = 0; power <= 100; power += 5) {
            const predResponse = await fetch(`/api/efficiency-curve/prediction?fan_power=${power}&tool_id=${toolId}`);
            const pred = await predResponse.json();
            theoreticalCurve.push({
                power: power,
                efficiency: parseFloat(pred.predicted_efficiency),
                lossRate: parseFloat(pred.predicted_loss_rate)
            });
        }
        
        curveChart.setData(filteredEmpirical, theoreticalCurve);
    } catch (error) {
        console.error('加载效率曲线失败:', error);
    }
}

async function loadOptimalSettings() {
    try {
        const response = await fetch(`/api/analysis/optimal-settings${currentTool ? '?tool_id=' + currentTool.id : ''}`);
        const data = await response.json();
        
        document.getElementById('dataCount').textContent = data.current_count + ' 次模拟';
        
        if (data.top_20_percent_settings) {
            document.getElementById('recPower').innerHTML = 
                data.top_20_percent_settings.recommended_fan_power + '%' +
                (data.top_20_percent_settings.recommended_fan_power === (currentTool?.physics?.optimalFanPower || 65) 
                    ? ' <span class="optimal-badge">最优</span>' : '');
            document.getElementById('recHeight').textContent = 
                data.top_20_percent_settings.recommended_throw_height + '%';
            document.getElementById('expEfficiency').textContent = 
                data.top_20_percent_settings.expected_efficiency + '%';
        } else {
            document.getElementById('recPower').textContent = (currentTool?.physics?.optimalFanPower || 65) + '%';
            document.getElementById('recHeight').textContent = (currentTool?.physics?.optimalThrowHeight || 50) + '%';
            document.getElementById('expEfficiency').textContent = '--';
        }
        
        document.getElementById('confidence').textContent = 
            data.confidence ? data.confidence + '%' : (data.current_count >= 5 ? '50%' : '低');
    } catch (error) {
        console.error('加载最优设置失败:', error);
    }
}

async function init() {
    await loadTools();
    await loadFrameworkConfig();
    await loadEfficiencyCurveData();
    await loadOptimalSettings();
    drawScene();
    loadHistory();
    updatePrediction();
    curveChart.setCurrentFanPower(fanPower);
}

async function loadFrameworkConfig() {
    try {
        const response = await fetch('/api/framework/config');
        const config = await response.json();
        
        if (Object.keys(config).length > 0) {
            physics.importFrameworkData(config);
        }
    } catch (error) {
        console.log('框架配置加载失败，使用默认配置');
    }
}

init();

setInterval(() => {
    if (!isSimulating) {
        drawScene();
        particles.forEach(p => drawParticle(p));
        drawGroundParticles();
    }
}, 100);
