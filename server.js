const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3088;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const DATA_DIR = path.join(__dirname, 'data');
const SIMULATIONS_FILE = path.join(DATA_DIR, 'simulations.json');
const PARAMS_FILE = path.join(DATA_DIR, 'parameters.json');
const EFFICIENCY_DATA_FILE = path.join(DATA_DIR, 'efficiency_curve.json');
const FRAMEWORK_CONFIG_FILE = path.join(DATA_DIR, 'framework_config.json');
const TOOLS_FILE = path.join(DATA_DIR, 'ancient_tools.json');
const ANALYSIS_FILE = path.join(DATA_DIR, 'analysis_results.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readData(filePath, defaultValue) {
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error(`读取文件失败 ${filePath}:`, err.message);
  }
  return defaultValue;
}

function writeData(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error(`写入文件失败 ${filePath}:`, err.message);
  }
}

const ANCIENT_TOOLS = [
  {
    id: 'fan_hand',
    name: '手摇飏扇',
    period: '汉代 - 现代',
    description: '最古老的风选工具，通过手摇风扇产生气流',
    type: 'fan',
    physics: {
      windBaseForce: 0.8,
      windDecayRate: 0.004,
      optimalFanPower: 55,
      efficiencyMultiplier: 0.9
    },
    historical: {
      origin: '河南洛阳',
      earliestRecord: '西汉·《急就篇》',
      culturalNote: '"扇，翣也。从羽，扇声。"'
    },
    image: '🪭'
  },
  {
    id: 'fan_foot',
    name: '脚踏飏扇',
    period: '唐代 - 现代',
    description: '通过脚踏驱动，动力更强，适合大规模清选',
    type: 'fan',
    physics: {
      windBaseForce: 1.2,
      windDecayRate: 0.003,
      optimalFanPower: 65,
      efficiencyMultiplier: 1.0
    },
    historical: {
      origin: '陕西西安',
      earliestRecord: '唐·《耒耜经》',
      culturalNote: '脚踏式飏扇是古代粮食加工机械化的重要进步'
    },
    image: '⚙️'
  },
  {
    id: 'fan_water',
    name: '水转飏扇',
    period: '宋代 - 清代',
    description: '利用水力驱动，是古代最高效的清选工具',
    type: 'fan',
    physics: {
      windBaseForce: 1.5,
      windDecayRate: 0.0025,
      optimalFanPower: 70,
      efficiencyMultiplier: 1.1
    },
    historical: {
      origin: '浙江金华',
      earliestRecord: '宋·《天工开物》',
      culturalNote: '水转飏扇体现了古代中国对自然能源的巧妙利用'
    },
    image: '💧'
  },
  {
    id: 'sieve_bamboo',
    name: '竹筛',
    period: '新石器时代 - 现代',
    description: '通过筛分去除杂质，配合飏扇使用效果更佳',
    type: 'sieve',
    physics: {
      grainSizeMin: 3,
      grainSizeMax: 5,
      chaffSizeMax: 2,
      efficiencyMultiplier: 0.75
    },
    historical: {
      origin: '浙江河姆渡',
      earliestRecord: '新石器时代',
      culturalNote: '竹筛是人类最早的粮食加工工具之一'
    },
    image: '🎋'
  },
  {
    id: 'winnowing_basket',
    name: '簸箕',
    period: '新石器时代 - 现代',
    description: '通过上下簸动使谷物与杂质分离',
    type: 'winnowing',
    physics: {
      optimalThrowHeight: 60,
      vibrationFrequency: 3,
      efficiencyMultiplier: 0.65
    },
    historical: {
      origin: '陕西半坡',
      earliestRecord: '仰韶文化时期',
      culturalNote: '簸箕的发明体现了古人对空气动力学的朴素认识'
    },
    image: '🧺'
  }
];

let simulations = readData(SIMULATIONS_FILE, []);
let parameters = readData(PARAMS_FILE, {});
let efficiencyData = readData(EFFICIENCY_DATA_FILE, { empirical: [], theoretical: [] });
let frameworkConfig = readData(FRAMEWORK_CONFIG_FILE, {});
let ancientTools = readData(TOOLS_FILE, ANCIENT_TOOLS);
let analysisResults = readData(ANALYSIS_FILE, []);

app.get('/api/parameters', (req, res) => {
  const paramsArray = Object.entries(parameters).map(([name, value]) => ({
    param_name: name,
    param_value: value,
    updated_at: new Date().toISOString()
  }));
  res.json(paramsArray);
});

app.post('/api/parameters', (req, res) => {
  const { fan_power, throw_height, tool_id } = req.body;
  
  if (fan_power !== undefined) {
    parameters.fan_power = fan_power;
  }
  if (throw_height !== undefined) {
    parameters.throw_height = throw_height;
  }
  if (tool_id !== undefined) {
    parameters.tool_id = tool_id;
  }
  
  writeData(PARAMS_FILE, parameters);
  res.json({ success: true });
});

app.get('/api/tools', (req, res) => {
  res.json(ancientTools);
});

app.get('/api/tools/:id', (req, res) => {
  const tool = ancientTools.find(t => t.id === req.params.id);
  if (tool) {
    res.json(tool);
  } else {
    res.status(404).json({ error: 'Tool not found' });
  }
});

app.get('/api/tools/:id/physics', (req, res) => {
  const tool = ancientTools.find(t => t.id === req.params.id);
  if (tool) {
    res.json({
      toolId: tool.id,
      toolName: tool.name,
      physics: tool.physics,
      recommendedSettings: {
        optimalFanPower: tool.physics.optimalFanPower || 65,
        optimalThrowHeight: tool.physics.optimalThrowHeight || 50,
        expectedEfficiency: (85 * (tool.physics.efficiencyMultiplier || 1)).toFixed(1)
      }
    });
  } else {
    res.status(404).json({ error: 'Tool not found' });
  }
});

app.post('/api/tools', (req, res) => {
  const newTool = {
    id: req.body.id || `tool_${Date.now()}`,
    ...req.body,
    created_at: new Date().toISOString()
  };
  
  ancientTools.push(newTool);
  writeData(TOOLS_FILE, ancientTools);
  res.json({ id: newTool.id, success: true });
});

app.post('/api/simulations', (req, res) => {
  const {
    fan_power, throw_height, total_grains, clean_grains,
    lost_grains, chaff_removed, total_chaff, efficiency, loss_rate,
    tool_id
  } = req.body;

  const tool = ancientTools.find(t => t.id === tool_id);
  const efficiencyMultiplier = tool?.physics?.efficiencyMultiplier || 1;

  const newSimulation = {
    id: simulations.length > 0 ? Math.max(...simulations.map(s => s.id)) + 1 : 1,
    fan_power,
    throw_height,
    total_grains,
    clean_grains,
    lost_grains,
    chaff_removed,
    total_chaff: total_chaff || 0,
    efficiency,
    loss_rate,
    tool_id: tool_id || 'fan_foot',
    tool_name: tool?.name || '脚踏飏扇',
    efficiency_multiplier: efficiencyMultiplier,
    created_at: new Date().toISOString()
  };

  simulations.unshift(newSimulation);
  writeData(SIMULATIONS_FILE, simulations);
  
  res.json({ id: newSimulation.id, success: true });
});

app.get('/api/simulations', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  const toolId = req.query.tool_id;
  
  let result = simulations;
  if (toolId) {
    result = simulations.filter(s => s.tool_id === toolId);
  }
  
  result = result.slice(0, limit);
  res.json(result);
});

app.get('/api/simulations/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const simulation = simulations.find(s => s.id === id);
  
  if (simulation) {
    res.json(simulation);
  } else {
    res.status(404).json({ error: 'Simulation not found' });
  }
});

app.get('/api/efficiency-curve', (req, res) => {
  res.json(efficiencyData);
});

app.post('/api/efficiency-curve', (req, res) => {
  const { empirical, theoretical } = req.body;
  
  if (empirical) {
    efficiencyData.empirical = empirical;
  }
  if (theoretical) {
    efficiencyData.theoretical = theoretical;
  }
  
  writeData(EFFICIENCY_DATA_FILE, efficiencyData);
  res.json({ success: true });
});

app.post('/api/efficiency-curve/record', (req, res) => {
  const { fan_power, throw_height, efficiency, loss_rate, tool_id } = req.body;
  
  const newRecord = {
    id: Date.now(),
    fanPower: fan_power,
    throwHeight: throw_height,
    efficiency: efficiency,
    lossRate: loss_rate,
    toolId: tool_id || 'fan_foot',
    timestamp: new Date().toISOString()
  };
  
  efficiencyData.empirical.push(newRecord);
  
  if (efficiencyData.empirical.length > 200) {
    efficiencyData.empirical = efficiencyData.empirical.slice(-200);
  }
  
  writeData(EFFICIENCY_DATA_FILE, efficiencyData);
  res.json({ success: true, id: newRecord.id });
});

app.get('/api/efficiency-curve/prediction', (req, res) => {
  const fanPower = parseFloat(req.query.fan_power) || 50;
  const throwHeight = parseFloat(req.query.throw_height) || 50;
  const toolId = req.query.tool_id || 'fan_foot';
  
  const tool = ancientTools.find(t => t.id === toolId);
  const physics = tool?.physics || {};
  
  const normalized = fanPower / 100;
  const optimalPoint = (physics.optimalFanPower || 65) / 100;
  const width = 0.4;
  const peakEfficiency = 0.92;
  const efficiencyMultiplier = physics.efficiencyMultiplier || 1;
  
  const gaussian = Math.exp(-Math.pow(normalized - optimalPoint, 2) / (2 * width * width));
  const baseLine = normalized * 0.3;
  const predictedEfficiency = Math.min(95, Math.max(5, (baseLine + gaussian * peakEfficiency * 0.7) * 100 * efficiencyMultiplier));
  
  const threshold = 0.3;
  const growthRate = 2.5;
  let predictedLossRate;
  if (normalized < threshold) {
    predictedLossRate = normalized * 2;
  } else {
    predictedLossRate = threshold * 2 + Math.pow((normalized - threshold) * growthRate, 1.5) * 100;
  }
  
  const heightFactor = 0.8 + (throwHeight / 100) * 0.4;
  const adjustedEfficiency = predictedEfficiency * heightFactor;
  
  res.json({
    fan_power: fanPower,
    throw_height: throwHeight,
    tool_id: toolId,
    predicted_efficiency: adjustedEfficiency.toFixed(1),
    predicted_loss_rate: predictedLossRate.toFixed(1),
    optimal_fan_power: physics.optimalFanPower || 65,
    efficiency_multiplier: efficiencyMultiplier
  });
});

app.get('/api/analysis/summary', (req, res) => {
  const toolId = req.query.tool_id;
  let filteredSims = simulations;
  
  if (toolId) {
    filteredSims = simulations.filter(s => s.tool_id === toolId);
  }
  
  if (filteredSims.length === 0) {
    return res.json({
      total_simulations: 0,
      message: '暂无数据，请先进行模拟'
    });
  }
  
  const avgEfficiency = filteredSims.reduce((sum, s) => sum + s.efficiency, 0) / filteredSims.length;
  const avgLossRate = filteredSims.reduce((sum, s) => sum + s.loss_rate, 0) / filteredSims.length;
  const avgFanPower = filteredSims.reduce((sum, s) => sum + s.fan_power, 0) / filteredSims.length;
  const totalGrainsProcessed = filteredSims.reduce((sum, s) => sum + s.total_grains, 0);
  const totalChaffRemoved = filteredSims.reduce((sum, s) => sum + s.chaff_removed, 0);
  
  const bestEfficiency = Math.max(...filteredSims.map(s => s.efficiency));
  const bestSimulation = filteredSims.find(s => s.efficiency === bestEfficiency);
  
  const efficiencyByPower = {};
  for (let i = 0; i <= 100; i += 10) {
    const rangeSims = filteredSims.filter(s => s.fan_power >= i && s.fan_power < i + 10);
    if (rangeSims.length > 0) {
      efficiencyByPower[i] = {
        avg_efficiency: rangeSims.reduce((sum, s) => sum + s.efficiency, 0) / rangeSims.length,
        avg_loss_rate: rangeSims.reduce((sum, s) => sum + s.loss_rate, 0) / rangeSims.length,
        count: rangeSims.length
      };
    }
  }
  
  const result = {
    total_simulations: filteredSims.length,
    tool_id: toolId || 'all',
    summary: {
      average_efficiency: avgEfficiency.toFixed(1),
      average_loss_rate: avgLossRate.toFixed(1),
      average_fan_power: avgFanPower.toFixed(0),
      total_grains_processed: totalGrainsProcessed,
      total_chaff_removed: totalChaffRemoved,
      best_efficiency: bestEfficiency.toFixed(1),
      best_settings: bestSimulation ? {
        fan_power: bestSimulation.fan_power,
        throw_height: bestSimulation.throw_height,
        tool_id: bestSimulation.tool_id
      } : null
    },
    efficiency_by_power_range: efficiencyByPower,
    generated_at: new Date().toISOString()
  };
  
  analysisResults.unshift(result);
  if (analysisResults.length > 50) {
    analysisResults = analysisResults.slice(0, 50);
  }
  writeData(ANALYSIS_FILE, analysisResults);
  
  res.json(result);
});

app.get('/api/analysis/trend', (req, res) => {
  const toolId = req.query.tool_id;
  const days = parseInt(req.query.days) || 7;
  
  let filteredSims = simulations;
  if (toolId) {
    filteredSims = simulations.filter(s => s.tool_id === toolId);
  }
  
  const now = new Date();
  const daysAgo = new Date(now - days * 24 * 60 * 60 * 1000);
  
  const recentSims = filteredSims.filter(s => new Date(s.created_at) >= daysAgo);
  
  const trendData = [];
  for (let i = days - 1; i >= 0; i--) {
    const dayStart = new Date(now - i * 24 * 60 * 60 * 1000);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    
    const daySims = recentSims.filter(s => {
      const simDate = new Date(s.created_at);
      return simDate >= dayStart && simDate < dayEnd;
    });
    
    if (daySims.length > 0) {
      trendData.push({
        date: dayStart.toISOString().split('T')[0],
        count: daySims.length,
        avg_efficiency: (daySims.reduce((sum, s) => sum + s.efficiency, 0) / daySims.length).toFixed(1),
        avg_loss_rate: (daySims.reduce((sum, s) => sum + s.loss_rate, 0) / daySims.length).toFixed(1),
        best_efficiency: Math.max(...daySims.map(s => s.efficiency)).toFixed(1)
      });
    }
  }
  
  const toolComparison = ancientTools.map(tool => {
    const toolSims = simulations.filter(s => s.tool_id === tool.id);
    if (toolSims.length === 0) return null;
    
    return {
      tool_id: tool.id,
      tool_name: tool.name,
      tool_image: tool.image,
      simulation_count: toolSims.length,
      avg_efficiency: (toolSims.reduce((sum, s) => sum + s.efficiency, 0) / toolSims.length).toFixed(1),
      avg_loss_rate: (toolSims.reduce((sum, s) => sum + s.loss_rate, 0) / toolSims.length).toFixed(1),
      best_efficiency: Math.max(...toolSims.map(s => s.efficiency)).toFixed(1)
    };
  }).filter(Boolean);
  
  res.json({
    period_days: days,
    total_simulations_in_period: recentSims.length,
    trend_data: trendData,
    tool_comparison: toolComparison,
    generated_at: new Date().toISOString()
  });
});

app.get('/api/analysis/optimal-settings', (req, res) => {
  const toolId = req.query.tool_id;
  let filteredSims = simulations;
  
  if (toolId) {
    filteredSims = simulations.filter(s => s.tool_id === toolId);
  }
  
  if (filteredSims.length < 5) {
    return res.json({
      recommendation: '需要至少5次模拟数据才能生成推荐设置',
      minimum_required: 5,
      current_count: filteredSims.length
    });
  }
  
  const sortedByEfficiency = [...filteredSims].sort((a, b) => b.efficiency - a.efficiency);
  const top20 = sortedByEfficiency.slice(0, Math.ceil(filteredSims.length * 0.2));
  
  const avgFanPower = top20.reduce((sum, s) => sum + s.fan_power, 0) / top20.length;
  const avgThrowHeight = top20.reduce((sum, s) => sum + s.throw_height, 0) / top20.length;
  const avgEfficiency = top20.reduce((sum, s) => sum + s.efficiency, 0) / top20.length;
  const avgLossRate = top20.reduce((sum, s) => sum + s.loss_rate, 0) / top20.length;
  
  let bestBalance = null;
  let bestBalanceScore = -Infinity;
  
  filteredSims.forEach(sim => {
    const score = sim.efficiency * 1.2 - sim.loss_rate * 0.8;
    if (score > bestBalanceScore) {
      bestBalanceScore = score;
      bestBalance = sim;
    }
  });
  
  const powerEfficiencyData = [];
  for (let power = 10; power <= 100; power += 10) {
    const rangeSims = filteredSims.filter(s => s.fan_power >= power - 5 && s.fan_power < power + 5);
    if (rangeSims.length >= 2) {
      powerEfficiencyData.push({
        fan_power: power,
        avg_efficiency: rangeSims.reduce((sum, s) => sum + s.efficiency, 0) / rangeSims.length,
        avg_loss_rate: rangeSims.reduce((sum, s) => sum + s.loss_rate, 0) / rangeSims.length,
        sample_count: rangeSims.length
      });
    }
  }
  
  const tool = ancientTools.find(t => t.id === (toolId || 'fan_foot'));
  const theoreticalOptimal = tool?.physics?.optimalFanPower || 65;
  
  res.json({
    based_on_simulations: filteredSims.length,
    top_20_percent_settings: {
      recommended_fan_power: Math.round(avgFanPower),
      recommended_throw_height: Math.round(avgThrowHeight),
      expected_efficiency: avgEfficiency.toFixed(1),
      expected_loss_rate: avgLossRate.toFixed(1)
    },
    best_balance_settings: bestBalance ? {
      fan_power: bestBalance.fan_power,
      throw_height: bestBalance.throw_height,
      efficiency: bestBalance.efficiency,
      loss_rate: bestBalance.loss_rate,
      balance_score: bestBalanceScore.toFixed(1)
    } : null,
    power_efficiency_curve: powerEfficiencyData,
    theoretical_optimal_power: theoreticalOptimal,
    confidence: Math.min(100, Math.round(filteredSims.length * 5))
  });
});

app.get('/api/analysis/export', (req, res) => {
  const exportData = {
    export_version: '2.0.0',
    exported_at: new Date().toISOString(),
    ancient_tools: ancientTools,
    simulations: simulations,
    efficiency_curve: efficiencyData,
    framework_config: frameworkConfig,
    analysis_summary: {
      total_simulations: simulations.length,
      tools_used: [...new Set(simulations.map(s => s.tool_id))],
      date_range: {
        first: simulations.length > 0 ? simulations[simulations.length - 1].created_at : null,
        last: simulations.length > 0 ? simulations[0].created_at : null
      }
    }
  };
  
  res.json(exportData);
});

app.get('/api/framework/config', (req, res) => {
  res.json(frameworkConfig);
});

app.post('/api/framework/config', (req, res) => {
  frameworkConfig = { ...frameworkConfig, ...req.body };
  writeData(FRAMEWORK_CONFIG_FILE, frameworkConfig);
  res.json({ success: true });
});

app.post('/api/framework/config/export', (req, res) => {
  const exportData = {
    version: '1.0.0',
    exported_at: new Date().toISOString(),
    framework: frameworkConfig,
    efficiency_curve: efficiencyData
  };
  res.json(exportData);
});

app.post('/api/framework/config/import', (req, res) => {
  const data = req.body;
  
  if (data.framework) {
    frameworkConfig = data.framework;
    writeData(FRAMEWORK_CONFIG_FILE, frameworkConfig);
  }
  
  if (data.efficiency_curve) {
    efficiencyData = data.efficiency_curve;
    writeData(EFFICIENCY_DATA_FILE, efficiencyData);
  }
  
  res.json({ success: true });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`古代飏扇清选模拟服务器运行在 http://localhost:${PORT}`);
  console.log('数据存储目录:', DATA_DIR);
  console.log('已加载古代农具数量:', ancientTools.length);
});
