class AncientAgriculturePhysics {
    constructor() {
        this.frameworkVersion = '1.0.0';
        this.frameworkName = '古代飏扇清选物理框架';
        
        this.gravity = 0.15;
        this.airResistance = 0.995;
        
        this.aerodynamics = new AerodynamicsModel();
        this.particleSettlement = new ParticleSettlementModel();
        this.throwMechanics = new ThrowMechanicsModel();
        this.efficiencyCurve = new FanPowerEfficiencyCurve();
    }

    createParticle(x, y, type, throwHeightPercent) {
        const params = this.throwMechanics.calculateInitialVelocity(throwHeightPercent);
        
        return {
            x: x,
            y: y,
            type: type,
            mass: type === 'grain' ? this.particleSettlement.grainMass : this.particleSettlement.chaffMass,
            drag: type === 'grain' ? this.aerodynamics.grainDragCoeff : this.aerodynamics.chaffDragCoeff,
            radius: type === 'grain' ? 4 : 3,
            vx: params.vx,
            vy: params.vy,
            settled: false,
            collected: false,
            lost: false
        };
    }

    updateParticle(particle, fanPowerPercent, fanPositionX, canvasWidth, canvasHeight) {
        if (particle.settled || particle.collected || particle.lost) return;

        const windForce = this.aerodynamics.calculateWindForce(fanPowerPercent);
        const distanceFromFan = Math.max(0, particle.x - fanPositionX);
        const windDecay = this.aerodynamics.calculateWindDecay(distanceFromFan);
        const effectiveWind = windForce * windDecay;
        
        const windAccel = effectiveWind * particle.drag / particle.mass;
        particle.vx += windAccel;
        particle.vy += this.gravity;
        
        particle.vx *= this.airResistance;
        particle.vy *= this.airResistance;

        particle.x += particle.vx;
        particle.y += particle.vy;

        this.particleSettlement.checkSettlement(particle, canvasWidth, canvasHeight);
    }

    getPredictedEfficiency(fanPowerPercent, throwHeightPercent) {
        return this.efficiencyCurve.getEfficiency(fanPowerPercent, throwHeightPercent);
    }

    recordSimulationData(fanPowerPercent, throwHeightPercent, actualEfficiency, actualLossRate) {
        this.efficiencyCurve.recordActualData(
            fanPowerPercent, 
            throwHeightPercent, 
            actualEfficiency, 
            actualLossRate
        );
    }

    exportFrameworkData() {
        return {
            version: this.frameworkVersion,
            name: this.frameworkName,
            aerodynamics: this.aerodynamics.exportConfig(),
            particleSettlement: this.particleSettlement.exportConfig(),
            throwMechanics: this.throwMechanics.exportConfig(),
            efficiencyCurve: this.efficiencyCurve.exportData()
        };
    }

    importFrameworkData(data) {
        if (data.aerodynamics) this.aerodynamics.importConfig(data.aerodynamics);
        if (data.particleSettlement) this.particleSettlement.importConfig(data.particleSettlement);
        if (data.throwMechanics) this.throwMechanics.importConfig(data.throwMechanics);
        if (data.efficiencyCurve) this.efficiencyCurve.importData(data.efficiencyCurve);
    }
}

class AerodynamicsModel {
    constructor() {
        this.windBaseForce = 1.2;
        this.windDecayRate = 0.003;
        this.grainDragCoeff = 0.08;
        this.chaffDragCoeff = 0.45;
        this.turbulenceIntensity = 0.1;
    }

    calculateWindForce(fanPowerPercent) {
        const normalizedPower = fanPowerPercent / 100;
        const powerCurve = Math.pow(normalizedPower, 1.3);
        return powerCurve * this.windBaseForce;
    }

    calculateWindDecay(distance) {
        return Math.exp(-distance * this.windDecayRate);
    }

    calculateTurbulence(time, position) {
        return Math.sin(time * 0.01 + position * 0.1) * this.turbulenceIntensity;
    }

    exportConfig() {
        return {
            windBaseForce: this.windBaseForce,
            windDecayRate: this.windDecayRate,
            grainDragCoeff: this.grainDragCoeff,
            chaffDragCoeff: this.chaffDragCoeff,
            turbulenceIntensity: this.turbulenceIntensity
        };
    }

    importConfig(config) {
        Object.assign(this, config);
    }
}

class ParticleSettlementModel {
    constructor() {
        this.grainMass = 1.0;
        this.chaffMass = 0.15;
        this.grainTerminalVelocity = 3.5;
        this.chaffTerminalVelocity = 1.2;
        this.bounceFactor = 0.3;
        this.frictionFactor = 0.5;
        this.collectZoneRatio = { start: 0.6, end: 0.85 };
    }

    checkSettlement(particle, canvasWidth, canvasHeight) {
        const groundY = canvasHeight - 50;
        const collectZoneX = canvasWidth * this.collectZoneRatio.start;
        const collectZoneEnd = canvasWidth * this.collectZoneRatio.end;

        if (particle.y >= groundY - particle.radius) {
            particle.y = groundY - particle.radius;
            
            if (Math.abs(particle.vy) > 0.5) {
                particle.vy = -particle.vy * this.bounceFactor;
            } else {
                particle.vy = 0;
            }
            
            particle.vx *= this.frictionFactor;
            
            if (Math.abs(particle.vx) < 0.1 && Math.abs(particle.vy) < 0.1) {
                particle.settled = true;
                
                if (particle.x >= collectZoneX && particle.x <= collectZoneEnd) {
                    if (particle.type === 'grain') {
                        particle.collected = true;
                    }
                } else if (particle.x > collectZoneEnd) {
                    if (particle.type === 'grain') {
                        particle.lost = true;
                    }
                }
            }
        }

        if (particle.x < -50 || particle.x > canvasWidth + 50) {
            particle.lost = true;
            particle.settled = true;
        }
    }

    calculateSettlementTime(particleType, height) {
        const mass = particleType === 'grain' ? this.grainMass : this.chaffMass;
        const terminalV = particleType === 'grain' ? this.grainTerminalVelocity : this.chaffTerminalVelocity;
        return Math.sqrt(2 * height / 0.15) * (1 + (1 - mass) * 0.5);
    }

    exportConfig() {
        return {
            grainMass: this.grainMass,
            chaffMass: this.chaffMass,
            grainTerminalVelocity: this.grainTerminalVelocity,
            chaffTerminalVelocity: this.chaffTerminalVelocity,
            bounceFactor: this.bounceFactor,
            frictionFactor: this.frictionFactor,
            collectZoneRatio: this.collectZoneRatio
        };
    }

    importConfig(config) {
        Object.assign(this, config);
    }
}

class ThrowMechanicsModel {
    constructor() {
        this.baseSpeed = 3;
        this.maxSpeedBonus = 8;
        this.angleSpread = 0.8;
        this.batchIntensityWeights = { small: 0.3, medium: 0.4, large: 0.3 };
        this.chaffRatioRange = { min: 0.35, max: 0.55 };
        this.pauseProbability = 0.15;
        this.batchInterval = { min: 80, max: 140 };
    }

    calculateInitialVelocity(throwHeightPercent) {
        const normalizedHeight = throwHeightPercent / 100;
        const speed = this.baseSpeed + normalizedHeight * this.maxSpeedBonus;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * this.angleSpread;
        
        return {
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            speed: speed,
            angle: angle
        };
    }

    calculateBatchSize() {
        const rand = Math.random();
        let cumulative = 0;
        
        cumulative += this.batchIntensityWeights.small;
        if (rand < cumulative) return Math.floor(2 + Math.random() * 4);
        
        cumulative += this.batchIntensityWeights.medium;
        if (rand < cumulative) return Math.floor(5 + Math.random() * 8);
        
        return Math.floor(10 + Math.random() * 15);
    }

    calculateChaffRatio() {
        return this.chaffRatioRange.min + 
               Math.random() * (this.chaffRatioRange.max - this.chaffRatioRange.min);
    }

    calculateNextInterval() {
        if (Math.random() < this.pauseProbability) {
            return this.batchInterval.max * 2;
        }
        return this.batchInterval.min + 
               Math.random() * (this.batchInterval.max - this.batchInterval.min);
    }

    exportConfig() {
        return {
            baseSpeed: this.baseSpeed,
            maxSpeedBonus: this.maxSpeedBonus,
            angleSpread: this.angleSpread,
            batchIntensityWeights: this.batchIntensityWeights,
            chaffRatioRange: this.chaffRatioRange,
            pauseProbability: this.pauseProbability,
            batchInterval: this.batchInterval
        };
    }

    importConfig(config) {
        Object.assign(this, config);
    }
}

class FanPowerEfficiencyCurve {
    constructor() {
        this.empiricalData = [];
        this.theoreticalCurve = this.generateTheoreticalCurve();
        this.loadDefaultData();
    }

    generateTheoreticalCurve() {
        const curve = [];
        for (let power = 0; power <= 100; power += 5) {
            const efficiency = this.calculateTheoreticalEfficiency(power);
            const lossRate = this.calculateTheoreticalLossRate(power);
            curve.push({ power, efficiency, lossRate });
        }
        return curve;
    }

    calculateTheoreticalEfficiency(fanPower) {
        const normalized = fanPower / 100;
        const optimalPoint = 0.65;
        const width = 0.4;
        const peakEfficiency = 0.92;
        
        const gaussian = Math.exp(-Math.pow(normalized - optimalPoint, 2) / (2 * width * width));
        const baseLine = normalized * 0.3;
        
        return Math.min(95, Math.max(5, (baseLine + gaussian * peakEfficiency * 0.7) * 100));
    }

    calculateTheoreticalLossRate(fanPower) {
        const normalized = fanPower / 100;
        const threshold = 0.3;
        const growthRate = 2.5;
        
        if (normalized < threshold) {
            return normalized * 2;
        }
        return threshold * 2 + Math.pow((normalized - threshold) * growthRate, 1.5) * 100;
    }

    getEfficiency(fanPowerPercent, throwHeightPercent = 50) {
        const heightFactor = 0.8 + (throwHeightPercent / 100) * 0.4;
        const baseEfficiency = this.calculateTheoreticalEfficiency(fanPowerPercent);
        
        const nearbyData = this.empiricalData.filter(d => 
            Math.abs(d.fanPower - fanPowerPercent) < 10
        );
        
        if (nearbyData.length > 0) {
            const avgActual = nearbyData.reduce((sum, d) => sum + d.efficiency, 0) / nearbyData.length;
            return (baseEfficiency * 0.7 + avgActual * 0.3) * heightFactor;
        }
        
        return baseEfficiency * heightFactor;
    }

    getLossRate(fanPowerPercent) {
        const baseLoss = this.calculateTheoreticalLossRate(fanPowerPercent);
        
        const nearbyData = this.empiricalData.filter(d => 
            Math.abs(d.fanPower - fanPowerPercent) < 10
        );
        
        if (nearbyData.length > 0) {
            const avgActual = nearbyData.reduce((sum, d) => sum + d.lossRate, 0) / nearbyData.length;
            return baseLoss * 0.6 + avgActual * 0.4;
        }
        
        return baseLoss;
    }

    recordActualData(fanPowerPercent, throwHeightPercent, actualEfficiency, actualLossRate) {
        this.empiricalData.push({
            id: Date.now(),
            fanPower: fanPowerPercent,
            throwHeight: throwHeightPercent,
            efficiency: actualEfficiency,
            lossRate: actualLossRate,
            timestamp: new Date().toISOString()
        });

        if (this.empiricalData.length > 100) {
            this.empiricalData = this.empiricalData.slice(-100);
        }
    }

    loadDefaultData() {
        const defaultData = [
            { fanPower: 20, efficiency: 15, lossRate: 2 },
            { fanPower: 30, efficiency: 35, lossRate: 4 },
            { fanPower: 40, efficiency: 55, lossRate: 6 },
            { fanPower: 50, efficiency: 72, lossRate: 8 },
            { fanPower: 60, efficiency: 85, lossRate: 12 },
            { fanPower: 70, efficiency: 88, lossRate: 18 },
            { fanPower: 80, efficiency: 82, lossRate: 25 },
            { fanPower: 90, efficiency: 75, lossRate: 35 },
            { fanPower: 100, efficiency: 65, lossRate: 45 }
        ];

        defaultData.forEach(d => {
            this.empiricalData.push({
                id: Date.now() + d.fanPower,
                fanPower: d.fanPower,
                throwHeight: 50,
                efficiency: d.efficiency,
                lossRate: d.lossRate,
                timestamp: new Date().toISOString()
            });
        });
    }

    getCurveData() {
        return {
            theoretical: this.theoreticalCurve,
            empirical: this.empiricalData
        };
    }

    exportData() {
        return {
            empiricalData: this.empiricalData,
            theoreticalCurve: this.theoreticalCurve
        };
    }

    importData(data) {
        if (data.empiricalData) {
            this.empiricalData = data.empiricalData;
        }
        if (data.theoreticalCurve) {
            this.theoreticalCurve = data.theoreticalCurve;
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        AncientAgriculturePhysics,
        AerodynamicsModel,
        ParticleSettlementModel,
        ThrowMechanicsModel,
        FanPowerEfficiencyCurve
    };
}
