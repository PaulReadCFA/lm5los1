import { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";

function Card({ title, children, className = "" }) {
  return (
    <div className={`bg-white rounded-2xl shadow-md p-5 border border-gray-100 ${className}`}>
      <h2 className="font-serif text-xl text-slate-800 mb-3">{title}</h2>
      <div className="font-sans text-sm text-black/80">{children}</div>
    </div>
  );
}

function safeParseFloat(value, fallback = 0) {
  const parsed = parseFloat(value);
  return isNaN(parsed) ? fallback : parsed;
}

function calculatePortfolioMetrics(assets, correlations) {
  const n = assets.length;
  
  // Calculate portfolio expected return (weighted average)
  const portfolioReturn = assets.reduce((sum, asset) => {
    return sum + (asset.weight / 100) * (asset.expectedReturn / 100);
  }, 0);
  
  // Build covariance matrix from correlations
  const covMatrix = [];
  for (let i = 0; i < n; i++) {
    covMatrix[i] = [];
    for (let j = 0; j < n; j++) {
      const σi = assets[i].stdDev / 100;
      const σj = assets[j].stdDev / 100;
      const ρij = correlations[i][j];
      // Covariance: Cov(i,j) = ρij × σi × σj
      covMatrix[i][j] = ρij * σi * σj;
    }
  }
  
  // Calculate portfolio variance using w'Σw (matrix multiplication)
  let portfolioVariance = 0;
  let varianceTermsSum = 0;
  let covarianceTermsSum = 0;
  
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const wi = assets[i].weight / 100;
      const wj = assets[j].weight / 100;
      const term = wi * wj * covMatrix[i][j];
      portfolioVariance += term;
      
      if (i === j) {
        varianceTermsSum += term;
      } else if (j > i) {
        // Count covariance terms once (they appear twice in full matrix)
        covarianceTermsSum += 2 * term;
      }
    }
  }
  
  const portfolioStdDev = Math.sqrt(portfolioVariance);
  
  return {
    portfolioReturn: portfolioReturn * 100,
    portfolioStdDev: portfolioStdDev * 100,
    portfolioVariance: portfolioVariance * 10000, // Convert to %²
    varianceTermsSum: varianceTermsSum * 10000,
    covarianceTermsSum: covarianceTermsSum * 10000,
    covMatrix: covMatrix,
    isValid: portfolioVariance >= 0
  };
}

export default function FiveAssetPortfolio() {
  const [assets, setAssets] = useState([
    { name: "Asset 1", expectedReturn: 6.0, stdDev: 15.0, weight: 36 },
    { name: "Asset 2", expectedReturn: 6.5, stdDev: 17.0, weight: 10 },
    { name: "Asset 3", expectedReturn: 5.5, stdDev: 10.0, weight: 24 },
    { name: "Asset 4", expectedReturn: 5.5, stdDev: 12.0, weight: 21 },
    { name: "Asset 5", expectedReturn: 5.4, stdDev: 15.0, weight: 9 },
  ]);

  // Correlation matrix (5x5, symmetric)
  const [correlations, setCorrelations] = useState([
    [1.00, 0.25, 0.30, 0.40, 0.50],
    [0.25, 1.00, 0.40, 0.30, 0.25],
    [0.30, 0.40, 1.00, 0.35, 0.45],
    [0.40, 0.30, 0.35, 1.00, 0.50],
    [0.50, 0.25, 0.45, 0.50, 1.00],
  ]);

  const [showCorrelations, setShowCorrelations] = useState(false);

  const handleAssetChange = (index, field, value) => {
    const updated = [...assets];
    updated[index][field] = safeParseFloat(value);
    setAssets(updated);
  };

  const handleCorrelationChange = (i, j, value) => {
    const updated = correlations.map(row => [...row]);
    const corr = safeParseFloat(value);
    updated[i][j] = corr;
    updated[j][i] = corr; // Keep symmetric
    setCorrelations(updated);
  };

  // Input validation
  const validateInputs = () => {
    const errors = [];
    
    let totalWeight = 0;
    assets.forEach((asset, index) => {
      if (asset.expectedReturn < -50 || asset.expectedReturn > 100) {
        errors.push(`${asset.name} Expected Return must be between -50% and 100%`);
      }
      if (asset.stdDev < 0 || asset.stdDev > 100) {
        errors.push(`${asset.name} Standard Deviation must be between 0% and 100%`);
      }
      if (asset.weight < 0 || asset.weight > 100) {
        errors.push(`${asset.name} Weight must be between 0% and 100%`);
      }
      totalWeight += asset.weight;
    });

    if (Math.abs(totalWeight - 100) > 0.01) {
      errors.push(`Total portfolio weight must equal 100% (currently ${totalWeight.toFixed(1)}%)`);
    }

    // Validate correlations
    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        if (correlations[i][j] < -1 || correlations[i][j] > 1) {
          errors.push(`Correlation between ${assets[i].name} and ${assets[j].name} must be between -1 and 1`);
        }
      }
    }
    
    return errors;
  };

  const inputErrors = validateInputs();

  const metrics = useMemo(() => {
    if (inputErrors.length > 0) return null;
    return calculatePortfolioMetrics(assets, correlations);
  }, [assets, correlations, inputErrors]);

  const chartData = useMemo(() => {
    if (!metrics) return [];
    
    return [
      {
        name: "Expected Portfolio Return",
        value: metrics.portfolioReturn,
        color: "#10b981"
      },
      {
        name: "Expected Portfolio Risk (Std Dev)",
        value: metrics.portfolioStdDev,
        color: "#f59e0b"
      }
    ];
  }, [metrics]);

  const CustomLabel = (props) => {
    const { x, y, width, height, value } = props;
    
    return (
      <text
        x={x + width / 2}
        y={y - 8}
        textAnchor="middle"
        fill="#000"
        fontSize="14"
        fontWeight="bold"
      >
        {value.toFixed(2)}%
      </text>
    );
  };

  const totalWeight = assets.reduce((sum, asset) => sum + asset.weight, 0);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <main className="max-w-6xl mx-auto px-4">
        <Card title="Five-Asset Portfolio: Expected Return and Risk" className="w-full">
          
          {/* Asset Parameters Table */}
          <div className="mb-6">
            <h3 className="font-serif text-lg text-slate-700 mb-3">Asset Parameters</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-gray-300 text-sm">
                <caption className="sr-only">
                  Asset parameters including expected returns, standard deviations, and portfolio weights
                </caption>
                <thead>
                  <tr className="bg-gray-50">
                    <th scope="col" className="border border-gray-300 px-3 py-2 text-left font-semibold">
                      Asset
                    </th>
                    <th scope="col" className="border border-gray-300 px-3 py-2 text-center font-semibold">
                      Expected Return (%) <span className="text-gray-500 font-normal">(-50 to 100)</span>
                    </th>
                    <th scope="col" className="border border-gray-300 px-3 py-2 text-center font-semibold">
                      Standard Deviation (%) <span className="text-gray-500 font-normal">(0 to 100)</span>
                    </th>
                    <th scope="col" className="border border-gray-300 px-3 py-2 text-center font-semibold">
                      Weight (%) <span className="text-gray-500 font-normal">(0 to 100)</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((asset, i) => (
                    <tr key={asset.name}>
                      <th scope="row" className="border border-gray-300 px-3 py-2 font-semibold bg-gray-50">
                        {asset.name}
                      </th>
                      <td className="border border-gray-300 px-2 py-2">
                        <input
                          id={`return-${i}`}
                          type="number"
                          min="-50"
                          max="100"
                          step="0.1"
                          value={asset.expectedReturn}
                          onChange={(e) => handleAssetChange(i, "expectedReturn", e.target.value)}
                          className="w-full rounded border px-2 py-1 text-center focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none"
                          aria-describedby={`return-help-${i}`}
                        />
                        <span id={`return-help-${i}`} className="sr-only">
                          Enter expected return percentage for {asset.name}
                        </span>
                      </td>
                      <td className="border border-gray-300 px-2 py-2">
                        <input
                          id={`stddev-${i}`}
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={asset.stdDev}
                          onChange={(e) => handleAssetChange(i, "stdDev", e.target.value)}
                          className="w-full rounded border px-2 py-1 text-center focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none"
                          aria-describedby={`stddev-help-${i}`}
                        />
                        <span id={`stddev-help-${i}`} className="sr-only">
                          Enter standard deviation percentage for {asset.name}
                        </span>
                      </td>
                      <td className="border border-gray-300 px-2 py-2">
                        <input
                          id={`weight-${i}`}
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={asset.weight}
                          onChange={(e) => handleAssetChange(i, "weight", e.target.value)}
                          className="w-full rounded border px-2 py-1 text-center focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none"
                          aria-describedby={`weight-help-${i}`}
                        />
                        <span id={`weight-help-${i}`} className="sr-only">
                          Enter portfolio weight percentage for {asset.name}
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-gray-100 font-semibold">
                    <th scope="row" className="border border-gray-300 px-3 py-2 text-left">
                      Total
                    </th>
                    <td className="border border-gray-300 px-2 py-2"></td>
                    <td className="border border-gray-300 px-2 py-2"></td>
                    <td className={`border border-gray-300 px-2 py-2 text-center ${
                      Math.abs(totalWeight - 100) > 0.01 ? 'text-red-600' : 'text-green-600'
                    }`}>
                      {totalWeight.toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Correlation Matrix (Collapsible) */}
          <div className="mb-6">
            <button
              onClick={() => setShowCorrelations(!showCorrelations)}
              className="flex items-center gap-2 font-serif text-lg text-slate-700 hover:text-slate-900 mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-2 py-1"
              aria-expanded={showCorrelations}
              aria-controls="correlation-matrix-section"
            >
              <span className="text-xl">{showCorrelations ? '▼' : '▶'}</span>
              Correlation Matrix (Click to {showCorrelations ? 'Hide' : 'Show'})
            </button>
            
            {showCorrelations && (
              <div id="correlation-matrix-section" className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300 text-sm">
                  <caption className="text-left text-xs text-gray-600 mb-2">
                    Correlation coefficients between asset returns. Values range from -1 (perfect negative correlation) to +1 (perfect positive correlation).
                  </caption>
                  <thead>
                    <tr className="bg-gray-50">
                      <th scope="col" className="border border-gray-300 px-3 py-2"></th>
                      {assets.map(asset => (
                        <th key={asset.name} scope="col" className="border border-gray-300 px-3 py-2 text-center font-semibold">
                          {asset.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {assets.map((rowAsset, i) => (
                      <tr key={rowAsset.name}>
                        <th scope="row" className="border border-gray-300 px-3 py-2 font-semibold bg-gray-50">
                          {rowAsset.name}
                        </th>
                        {assets.map((colAsset, j) => {
                          const isDiagonal = i === j;
                          const isUpperTriangle = j > i;
                          
                          return (
                            <td key={colAsset.name} className={`border border-gray-300 px-2 py-2 ${isDiagonal ? 'bg-blue-50' : ''}`}>
                              {isDiagonal ? (
                                <div className="text-center font-semibold">1.00</div>
                              ) : isUpperTriangle ? (
                                <input
                                  type="number"
                                  min="-1"
                                  max="1"
                                  step="0.01"
                                  value={correlations[i][j]}
                                  onChange={(e) => handleCorrelationChange(i, j, e.target.value)}
                                  className="w-full rounded border px-2 py-1 text-center text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none"
                                  aria-label={`Correlation between ${rowAsset.name} and ${colAsset.name}`}
                                />
                              ) : (
                                <div className="text-center text-gray-400 text-xs">{correlations[i][j].toFixed(2)}</div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-2 text-xs text-gray-600">
                  Note: Only edit the upper triangle (above diagonal). Lower triangle mirrors automatically.
                </div>
              </div>
            )}
          </div>

          {/* Error Messages */}
          {inputErrors.length > 0 && (
            <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded-lg" role="alert">
              <div className="text-red-800 text-sm">
                <strong>Input Validation:</strong>
                <ul className="mt-1 list-disc list-inside">
                  {inputErrors.map((error, i) => (
                    <li key={i}>{error}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Portfolio Metrics Display */}
          {metrics && metrics.isValid && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="text-gray-700 font-semibold">Portfolio Expected Return</div>
                  <div className="text-2xl font-serif text-blue-600">{metrics.portfolioReturn.toFixed(2)}%</div>
                </div>
                <div>
                  <div className="text-gray-700 font-semibold">Portfolio Standard Deviation</div>
                  <div className="text-2xl font-serif text-blue-600">{metrics.portfolioStdDev.toFixed(2)}%</div>
                </div>
                <div>
                  <div className="text-gray-700 font-semibold">Portfolio Variance</div>
                  <div className="text-2xl font-serif text-blue-600">{metrics.portfolioVariance.toFixed(2)}%²</div>
                </div>
              </div>
              <div className="mt-3 text-xs text-gray-600">
                <strong>Formula:</strong> E(Rp) = Σwᵢ E(Rᵢ) | σ²(Rp) = w'Σw (matrix multiplication using covariance matrix)
              </div>
            </div>
          )}

          {/* Bar Chart */}
          {chartData.length > 0 && inputErrors.length === 0 && (
            <div className="mb-6">
              <h3 className="font-serif text-lg text-slate-700 mb-3" id="chart-title">
                Portfolio Return vs. Risk Comparison
              </h3>
              
              <div className="h-96" role="img" aria-labelledby="chart-title" aria-describedby="chart-description">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 40, right: 30, left: 30, bottom: 80 }}>
                    <XAxis 
                      dataKey="name"
                      angle={-15}
                      textAnchor="end"
                      height={80}
                      interval={0}
                      tick={{ fontSize: 12 }}
                    />
                    <YAxis 
                      label={{ value: 'Percentage (%)', angle: -90, position: 'insideLeft' }}
                      tickFormatter={(value) => `${value.toFixed(1)}%`}
                    />
                    <Tooltip 
                      formatter={(value) => `${value.toFixed(2)}%`}
                      contentStyle={{ fontSize: '12px' }}
                    />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                      <LabelList content={CustomLabel} position="top" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Screen reader data table */}
              <div className="sr-only">
                <h4 id="chart-description">Portfolio Metrics Comparison</h4>
                <table>
                  <caption>Comparison of portfolio expected return and risk</caption>
                  <thead>
                    <tr>
                      <th scope="col">Metric</th>
                      <th scope="col">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chartData.map(item => (
                      <tr key={item.name}>
                        <th scope="row">{item.name}</th>
                        <td>{item.value.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Educational Information */}
          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-semibold text-sm mb-2">Key Concepts:</h4>
            <div className="text-xs text-gray-700 space-y-2">
              <p>
                <strong>Expected Portfolio Return:</strong> The weighted average of individual asset returns: E(Rp) = Σwᵢ E(Rᵢ). 
                This is a linear relationship based solely on weights and expected returns.
              </p>
              <p>
                <strong>Portfolio Variance:</strong> Calculated as σ²(Rp) = w'Σw using matrix multiplication, where Σ is the covariance matrix 
                and w is the vector of weights. With n assets, there are n variance terms and n(n-1)/2 unique covariance terms.
              </p>
              <p>
                <strong>Covariance Matrix:</strong> Each entry Cov(i,j) = ρᵢⱼ × σᵢ × σⱼ, where ρᵢⱼ is the correlation coefficient. 
                The covariance matrix must be symmetric: Cov(i,j) = Cov(j,i), which means Corr(i,j) = Corr(j,i).
              </p>
              <p>
                <strong>Portfolio Risk (Standard Deviation):</strong> The square root of portfolio variance. NOT a simple weighted 
                average due to correlation effects between assets. Lower and negative correlations provide greater diversification benefits.
              </p>
              <p>
                <strong>Diversification Benefit:</strong> As the number of holdings increases, covariance becomes increasingly important 
                in determining portfolio risk. With 5 assets, there are 5 variance terms but 10 covariance terms affecting total portfolio variance.
              </p>
            </div>
            
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded">
              <h5 className="font-semibold text-sm mb-1 text-blue-800">📝 Note for Comparison with Excel</h5>
              <div className="text-xs text-gray-700 space-y-1">
                <p>
                  <strong>This calculator enforces mathematical correctness:</strong> When you edit a correlation value 
                  (e.g., Asset 1 vs Asset 3), the symmetric position (Asset 3 vs Asset 1) automatically updates to maintain 
                  matrix symmetry. This is required because Corr(i,j) = Corr(j,i) by definition.
                </p>
                <p>
                  <strong>Excel behavior:</strong> If you manually edit individual cells in an Excel correlation matrix, 
                  the symmetric cells do not auto-update. This can create a non-symmetric matrix, which is mathematically 
                  incorrect but Excel will still calculate with it, producing different results.
                </p>
                <p className="text-blue-700">
                  <strong>If your results differ from Excel:</strong> Check that both the upper and lower triangle of your 
                  Excel correlation matrix are symmetric. Update both Corr(i,j) and Corr(j,i) to the same value.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}