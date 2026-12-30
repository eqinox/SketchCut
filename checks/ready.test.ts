import { bedCases, presetCases } from './cases'
import { checkCabinets } from './run'

checkCabinets('Готовите шкафове', presetCases())
checkCabinets('Легла', bedCases())
