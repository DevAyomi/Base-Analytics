import { Request, Response } from 'express';
import { IProtocolAdapter } from '../services/adapters/IProtocolAdapter';
import { BaseWalletAdapter } from '../services/adapters/BaseWalletAdapter';
import { AerodromeAdapter } from '../services/adapters/AerodromeAdapter';
import { AaveAdapter } from '../services/adapters/AaveAdapter';
import { MorphoAdapter } from '../services/adapters/MorphoAdapter';
import { UniswapAdapter } from '../services/adapters/UniswapAdapter';
import { ethers } from 'ethers';

const provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || 'https://base.llamarpc.com');

const adapters: IProtocolAdapter[] = [
  new BaseWalletAdapter(),
  new AerodromeAdapter(),
  new AaveAdapter(),
  new MorphoAdapter(),
  new UniswapAdapter(),
];

function calculateSafetyScore(positions: any[]): number {
  let score = 100;
  
  const liquidityPositions = positions.filter(p => p.type === 'Liquidity');
  const borrowingPositions = positions.filter(p => p.type === 'Borrowing' || p.valueUsd < 0);
  const nftPositions = positions.filter(p => p.protocolName === 'Base NFTs');
  
  // Deduct for Liquidity (Impermanent Loss risk)
  score -= liquidityPositions.length * 15;
  
  // Deduct for Borrowing (Liquidation risk)
  score -= borrowingPositions.length * 20;

  // Deduct for NFTs if they are a large part of portfolio
  const totalValue = positions.reduce((sum, p) => sum + Math.abs(p.valueUsd), 0);
  const nftValue = nftPositions.reduce((sum, p) => sum + p.valueUsd, 0);
  if (totalValue > 0 && (nftValue / totalValue) > 0.3) {
    score -= 15;
  }

  return Math.max(0, Math.min(100, score));
}

export async function getPortfolio(req: Request, res: Response) {
  const address = req.params.address as string;
  
  if (!address || !address.startsWith('0x') || address.length !== 42) {
    res.status(400).json({ error: 'Invalid EVM wallet address' });
    return;
  }

  // --- DEMO METRICS ---
  const demoMetrics = {
    lastActive: '2 hours ago',
    riskLevel: 'Low',
    safetyScore: 84, // Default for demo
    recentTransactions: []
  };

  // --- MVP DEMO MODE ---
  if (address.toLowerCase() === '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee') {
    const positions = [
      {
        protocolName: 'Base Wallet',
        type: 'Wallet',
        valueUsd: 45000,
        assets: [
          { symbol: 'ETH', amount: '12.5', valueUsd: 37500 },
          { symbol: 'USDC', amount: '7500', valueUsd: 7500 }
        ]
      },
      {
        protocolName: 'Base NFTs',
        type: 'Wallet',
        valueUsd: 1450.50,
        assets: [
          { symbol: 'Tiny Based Frogs', amount: '2 NFTs', valueUsd: 800 },
          { symbol: 'BasePaint', amount: '5 NFTs', valueUsd: 650.50 }
        ]
      },
      {
        protocolName: 'Aerodrome Finance',
        type: 'Liquidity',
        valueUsd: 850390.50,
        assets: [
          { symbol: 'AERO', amount: '150430', valueUsd: 120344 },
          { symbol: 'USDC', amount: '730046', valueUsd: 730046 }
        ],
        riskIndicators: [{ label: 'Impermanent Loss Risk', value: 'High', level: 'warning' }]
      },
      {
        protocolName: 'Aave V3',
        type: 'Lending',
        valueUsd: 350000,
        assets: [{ symbol: 'cbETH', amount: '100', valueUsd: 350000 }],
        riskIndicators: [{ label: 'Health Factor', value: '1.85', level: 'safe' }]
      },
      {
        protocolName: 'Morpho',
        type: 'Lending',
        valueUsd: 207000,
        assets: [{ symbol: 'WETH', amount: '69', valueUsd: 207000 }],
        riskIndicators: [{ label: 'Leverage Proxy', value: '1.2x', level: 'warning' }]
      }
    ];

    res.json({
      address,
      accountMetrics: {
        ...demoMetrics,
        safetyScore: calculateSafetyScore(positions)
      },
      totalValueUsd: 1452390.50,
      positions
    });
    return;
  }

  try {
    const adapterPromises = adapters.map(adapter => 
        adapter.getUserPositions(address).then(res => {
            console.log(`[${adapter.protocolName}] Returned ${res.length} positions`);
            return res;
        }).catch(e => {
            console.error(`Adapter ${adapter.protocolName} failed for ${address}`, e);
            return [];
        })
    );
    
    const results = await Promise.all(adapterPromises);
    const allPositions = results.flat();
    
    const totalValueUsd = allPositions.reduce((sum, pos) => sum + pos.valueUsd, 0);
    const safetyScore = calculateSafetyScore(allPositions);
    
    const riskLevel = safetyScore < 40 ? 'High' : safetyScore < 75 ? 'Medium' : 'Low';

    res.json({
      address,
      accountMetrics: {
        lastActive: 'recently',
        riskLevel,
        safetyScore,
        recentTransactions: []
      },
      totalValueUsd,
      positions: allPositions
    });
  } catch (error) {
    console.error('Portfolio fetch error:', error);
    res.status(500).json({ error: 'Internal server error while fetching portfolio' });
  }
}
