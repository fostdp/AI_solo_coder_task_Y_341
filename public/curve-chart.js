class EfficiencyCurveChart {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.resize();
        
        this.data = {
            empirical: [],
            theoretical: [],
            currentFanPower: 50
        };
        
        this.colors = {
            efficiency: '#27ae60',
            loss: '#e74c3c',
            theoretical: '#3498db',
            grid: '#e0e0e0',
            axis: '#34495e'
        };
        
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';
        
        this.ctx.scale(dpr, dpr);
        this.width = rect.width;
        this.height = rect.height;
        
        this.padding = { top: 20, right: 20, bottom: 30, left: 40 };
        this.chartWidth = this.width - this.padding.left - this.padding.right;
        this.chartHeight = this.height - this.padding.top - this.padding.bottom;
    }

    setData(empiricalData, theoreticalData) {
        this.data.empirical = empiricalData || [];
        this.data.theoretical = theoreticalData || [];
        this.draw();
    }

    setCurrentFanPower(power) {
        this.data.currentFanPower = power;
        this.draw();
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        this.drawGrid();
        this.drawAxes();
        this.drawTheoreticalCurve();
        this.drawEmpiricalData();
        this.drawCurrentPowerIndicator();
        this.drawLegend();
    }

    drawGrid() {
        this.ctx.strokeStyle = this.colors.grid;
        this.ctx.lineWidth = 1;
        
        for (let i = 0; i <= 5; i++) {
            const y = this.padding.top + (this.chartHeight / 5) * i;
            this.ctx.beginPath();
            this.ctx.moveTo(this.padding.left, y);
            this.ctx.lineTo(this.width - this.padding.right, y);
            this.ctx.stroke();
        }
        
        for (let i = 0; i <= 5; i++) {
            const x = this.padding.left + (this.chartWidth / 5) * i;
            this.ctx.beginPath();
            this.ctx.moveTo(x, this.padding.top);
            this.ctx.lineTo(x, this.height - this.padding.bottom);
            this.ctx.stroke();
        }
    }

    drawAxes() {
        this.ctx.strokeStyle = this.colors.axis;
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.moveTo(this.padding.left, this.padding.top);
        this.ctx.lineTo(this.padding.left, this.height - this.padding.bottom);
        this.ctx.stroke();
        
        this.ctx.beginPath();
        this.ctx.moveTo(this.padding.left, this.height - this.padding.bottom);
        this.ctx.lineTo(this.width - this.padding.right, this.height - this.padding.bottom);
        this.ctx.stroke();
        
        this.ctx.fillStyle = this.colors.axis;
        this.ctx.font = '10px Microsoft YaHei';
        this.ctx.textAlign = 'center';
        
        for (let i = 0; i <= 5; i++) {
            const x = this.padding.left + (this.chartWidth / 5) * i;
            const value = i * 20;
            this.ctx.fillText(value + '%', x, this.height - this.padding.bottom + 15);
        }
        
        this.ctx.textAlign = 'right';
        for (let i = 0; i <= 5; i++) {
            const y = this.padding.top + (this.chartHeight / 5) * i;
            const value = 100 - i * 20;
            this.ctx.fillText(value + '%', this.padding.left - 5, y + 3);
        }
        
        this.ctx.save();
        this.ctx.translate(12, this.height / 2);
        this.ctx.rotate(-Math.PI / 2);
        this.ctx.textAlign = 'center';
        this.ctx.fillText('效率/损失率 (%)', 0, 0);
        this.ctx.restore();
        
        this.ctx.textAlign = 'center';
        this.ctx.fillText('扇动力度 (%)', this.width / 2, this.height - 5);
    }

    drawTheoreticalCurve() {
        if (this.data.theoretical.length === 0) return;
        
        this.ctx.strokeStyle = this.colors.theoretical;
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        
        this.ctx.beginPath();
        this.data.theoretical.forEach((point, index) => {
            const x = this.padding.left + (point.power / 100) * this.chartWidth;
            const y = this.padding.top + (1 - point.efficiency / 100) * this.chartHeight;
            
            if (index === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        });
        this.ctx.stroke();
        
        this.ctx.beginPath();
        this.data.theoretical.forEach((point, index) => {
            const x = this.padding.left + (point.power / 100) * this.chartWidth;
            const y = this.padding.top + (1 - point.lossRate / 100) * this.chartHeight;
            
            if (index === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        });
        this.ctx.stroke();
        
        this.ctx.setLineDash([]);
    }

    drawEmpiricalData() {
        if (this.data.empirical.length === 0) return;
        
        const binnedEfficiency = this.binDataByPower(this.data.empirical, 'efficiency');
        const binnedLoss = this.binDataByPower(this.data.empirical, 'lossRate');
        
        if (binnedEfficiency.length >= 2) {
            this.drawSmoothCurve(binnedEfficiency, this.colors.efficiency, 3);
        }
        
        if (binnedLoss.length >= 2) {
            this.drawSmoothCurve(binnedLoss, this.colors.loss, 3);
        }
        
        this.data.empirical.forEach(point => {
            const x = this.padding.left + (point.fanPower / 100) * this.chartWidth;
            
            const effY = this.padding.top + (1 - point.efficiency / 100) * this.chartHeight;
            this.ctx.fillStyle = this.colors.efficiency;
            this.ctx.beginPath();
            this.ctx.arc(x, effY, 3, 0, Math.PI * 2);
            this.ctx.fill();
            
            const lossY = this.padding.top + (1 - point.lossRate / 100) * this.chartHeight;
            this.ctx.fillStyle = this.colors.loss;
            this.ctx.beginPath();
            this.ctx.arc(x, lossY, 3, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }

    binDataByPower(data, field) {
        const bins = {};
        
        data.forEach(point => {
            const bin = Math.round(point.fanPower / 10) * 10;
            if (!bins[bin]) {
                bins[bin] = { sum: 0, count: 0 };
            }
            bins[bin].sum += point[field];
            bins[bin].count++;
        });
        
        return Object.entries(bins)
            .map(([power, values]) => ({
                fanPower: parseInt(power),
                value: values.sum / values.count
            }))
            .sort((a, b) => a.fanPower - b.fanPower);
    }

    drawSmoothCurve(points, color, lineWidth) {
        if (points.length < 2) return;
        
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = lineWidth;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        this.ctx.beginPath();
        
        for (let i = 0; i < points.length - 1; i++) {
            const x0 = this.padding.left + (points[i].fanPower / 100) * this.chartWidth;
            const y0 = this.padding.top + (1 - points[i].value / 100) * this.chartHeight;
            const x1 = this.padding.left + (points[i + 1].fanPower / 100) * this.chartWidth;
            const y1 = this.padding.top + (1 - points[i + 1].value / 100) * this.chartHeight;
            
            const xc = (x0 + x1) / 2;
            const yc = (y0 + y1) / 2;
            
            if (i === 0) {
                this.ctx.moveTo(x0, y0);
            }
            
            this.ctx.quadraticCurveTo(x0, y0, xc, yc);
            
            if (i === points.length - 2) {
                this.ctx.quadraticCurveTo(xc, yc, x1, y1);
            }
        }
        
        this.ctx.stroke();
    }

    drawCurrentPowerIndicator() {
        const x = this.padding.left + (this.data.currentFanPower / 100) * this.chartWidth;
        
        this.ctx.strokeStyle = '#f39c12';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([4, 4]);
        
        this.ctx.beginPath();
        this.ctx.moveTo(x, this.padding.top);
        this.ctx.lineTo(x, this.height - this.padding.bottom);
        this.ctx.stroke();
        
        this.ctx.setLineDash([]);
        
        this.ctx.fillStyle = '#f39c12';
        this.ctx.beginPath();
        this.ctx.moveTo(x - 8, this.padding.top - 8);
        this.ctx.lineTo(x + 8, this.padding.top - 8);
        this.ctx.lineTo(x, this.padding.top);
        this.ctx.closePath();
        this.ctx.fill();
        
        this.ctx.fillStyle = 'white';
        this.ctx.font = 'bold 10px Microsoft YaHei';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(this.data.currentFanPower + '%', x, this.padding.top - 10);
    }

    drawLegend() {
        const legends = [
            { label: '效率', color: this.colors.efficiency },
            { label: '损失率', color: this.colors.loss },
            { label: '理论值', color: this.colors.theoretical, dashed: true }
        ];
        
        let x = this.padding.left + 10;
        const y = this.padding.top + 15;
        
        legends.forEach((legend, index) => {
            this.ctx.fillStyle = legend.color;
            
            if (legend.dashed) {
                this.ctx.setLineDash([3, 3]);
                this.ctx.strokeStyle = legend.color;
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.moveTo(x, y);
                this.ctx.lineTo(x + 20, y);
                this.ctx.stroke();
                this.ctx.setLineDash([]);
            } else {
                this.ctx.fillRect(x, y - 3, 20, 6);
            }
            
            this.ctx.fillStyle = '#666';
            this.ctx.font = '10px Microsoft YaHei';
            this.ctx.textAlign = 'left';
            this.ctx.fillText(legend.label, x + 25, y + 3);
            
            x += 70;
        });
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = EfficiencyCurveChart;
}
