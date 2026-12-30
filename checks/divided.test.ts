import { dividedCases } from './cases'
import { checkCabinets } from './run'

checkCabinets('страници и рафтове във всички подредби', dividedCases(Number(process.env.CABINETS) || 60, Number(process.env.SEED) || 1))
