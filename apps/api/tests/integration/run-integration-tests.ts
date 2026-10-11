import { runIntegrationTests } from './orders.integration.test';

async function main() {
  console.log('================================================================');
  console.log('🚀 RUNNING TABLEPAY API SUPERTEST INTEGRATION SUITE');
  console.log('================================================================\n');

  try {
    await runIntegrationTests();
    console.log('================================================================');
    console.log('🎉 INTEGRATION TEST SUITE PASSED SUCCESSFULLY (100%)!');
    console.log('================================================================\n');
  } catch (err) {
    console.error('\n❌ Integration Test Suite Failed:', err);
    process.exit(1);
  }
}

main();
