const expectedMajorVersion = 24;
const actualVersion = process.versions.node;
const actualMajorVersion = Number.parseInt(actualVersion.split(".")[0], 10);

if (actualMajorVersion !== expectedMajorVersion) {
  console.error(
    `Node.js ${expectedMajorVersion}.x is required, but ${actualVersion} is running.`,
  );
  process.exitCode = 1;
} else {
  console.log(`Node.js verification passed: v${actualVersion}`);
  console.log(`Platform: ${process.platform} ${process.arch}`);
}
