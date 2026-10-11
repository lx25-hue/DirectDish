import { runPricingUnitTests } from './pricing.test';
import { runStateMachineUnitTests } from './stateMachine.test';

console.log('====================================================');
console.log('🚀 RUNNING TABLEPAY API UNIT TEST SUITE');
console.log('====================================================\n');

try {
  runPricingUnitTests();
  runStateMachineUnitTests();
  console.log('====================================================');
  console.log('🎉 ALL UNIT TESTS COMPLETED SUCCESSFULLY (100%)!');
  console.log('====================================================\n');
} catch (err) {
  console.error('\n❌ Unit Test Suite Failed:', err);
  process.exit(1);
}
