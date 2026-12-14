// Tests the "Check the findings against the threshold" step in
// .github/workflows/android-gradle-build.yml: the summary it writes and when it
// fails the job.
//
// The step is inline bash, so the test reads its `run: |` block out of the
// YAML and runs it with bash, the way the runner does. Its input is a Trivy JSON
// report in the shape `trivy sbom --format json --show-suppressed` writes (empty
// lists left out, as Trivy does). It needs bash and jq, as the runner has.
//
// Run with: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const yaml = fs.readFileSync(new URL('../.github/workflows/android-gradle-build.yml', import.meta.url), 'utf8');

function stepScript(name) {
	const lines = yaml.split(/\r?\n/);
	const step = lines.findIndex((l) => l.trim() === `- name: ${name}`);
	assert.ok(step >= 0, `${name} step not found in android-gradle-build.yml`);
	const run = lines.findIndex((l, i) => i > step && /^\s*run: \|\s*$/.test(l));
	assert.ok(run > step, `${name} step has no 'run: |' block`);
	const runIndent = lines[run].search(/\S/);
	const body = [];
	for (const line of lines.slice(run + 1)) {
		if (line.trim() !== '' && line.search(/\S/) <= runIndent) break;
		body.push(line);
	}
	const indent = Math.min(...body.filter((l) => l.trim() !== '').map((l) => l.search(/\S/)));
	return body.map((l) => l.slice(indent)).join('\n');
}

const script = stepScript('Check the findings against the threshold');

function vuln({ id, pkg = 'com.squareup.okhttp3:okhttp', installed = '4.9.0', fixed = '', severity, title = `${id} title` }) {
	const [group, name] = pkg.split(':');
	return {
		VulnerabilityID: id,
		PkgID: `${pkg}:${installed}`,
		PkgName: pkg,
		PkgIdentifier: { PURL: `pkg:maven/${group}/${name}@${installed}` },
		InstalledVersion: installed,
		...(fixed ? { FixedVersion: fixed } : {}),
		Status: fixed ? 'fixed' : 'affected',
		PrimaryURL: `https://avd.aquasec.com/nvd/${id.toLowerCase()}`,
		Title: title,
		Severity: severity,
	};
}

function suppressed(finding, statement) {
	return { Type: 'vulnerability', Status: 'ignored', ...(statement ? { Statement: statement } : {}), Source: '.trivyignore.yaml', Finding: finding };
}

function report({ vulns = [], ignored = [] } = {}) {
	const result = { Target: 'Java', Class: 'lang-pkgs', Type: 'jar' };
	if (vulns.length) result.Vulnerabilities = vulns;
	if (ignored.length) result.ExperimentalModifiedFindings = ignored;
	return { SchemaVersion: 2, ArtifactName: 'sbom.cdx.json', ArtifactType: 'cyclonedx', Results: [result] };
}

function check(trivyReport, env = {}) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-gate-'));
	fs.mkdirSync(path.join(dir, 'sca'));
	fs.writeFileSync(path.join(dir, 'sca', 'report.json'), JSON.stringify(trivyReport));
	fs.writeFileSync(path.join(dir, 'sca', 'sbom.cdx.json'), JSON.stringify({ bomFormat: 'CycloneDX', components: [{}, {}, {}] }));
	const summaryFile = path.join(dir, 'step_summary');
	fs.writeFileSync(summaryFile, '');
	const result = spawnSync('bash', ['-c', script], {
		cwd: dir,
		encoding: 'utf8',
		env: {
			...process.env,
			RUNNER_TEMP: dir,
			GITHUB_STEP_SUMMARY: summaryFile,
			FAIL_SEVERITIES: 'HIGH,CRITICAL',
			FAIL_UNFIXED: 'false',
			SCA_PROJECT: ':agiltalk',
			SCA_CONFIGURATION: 'releaseRuntimeClasspath',
			SCA_IGNORE_FILE: '.trivyignore.yaml',
			TRIVY_VERSION: '0.76.2',
			...env,
		},
	});
	return { ...result, summary: fs.readFileSync(summaryFile, 'utf8') };
}

const high = vuln({ id: 'CVE-2021-0001', severity: 'HIGH', fixed: '4.9.2' });
const criticalUnfixed = vuln({ id: 'CVE-2021-0002', pkg: 'com.example:lib', installed: '1.0', severity: 'CRITICAL' });
const medium = vuln({ id: 'CVE-2021-0003', severity: 'MEDIUM', fixed: '4.9.2' });

test('passes and says so when nothing is found', () => {
	const r = check(report());
	assert.equal(r.status, 0, r.stdout + r.stderr);
	assert.match(r.summary, /^### Dependency scan: `:agiltalk` `releaseRuntimeClasspath`$/m);
	assert.match(r.summary, /Trivy 0\.76\.2 checked 3 packages\. Findings at HIGH, CRITICAL that have a fixed version fail the job\./);
	assert.match(r.summary, /No known vulnerabilities\./);
	assert.match(r.stdout, /No findings fail the job\./);
});

test('passes on a report with no results at all', () => {
	const r = check({ SchemaVersion: 2, ArtifactName: 'sbom.cdx.json' });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	assert.match(r.summary, /No known vulnerabilities\./);
});

test('fails on a HIGH finding that has a fixed version, and lists it first', () => {
	const r = check(report({ vulns: [medium, high] }));
	assert.equal(r.status, 1, r.stdout + r.stderr);
	assert.match(r.stdout, /::error title=Dependency scan::1 finding\(s\) in :agiltalk releaseRuntimeClasspath fail the job/);
	assert.match(r.summary, /\*\*1 of 2 findings fail the job\.\*\*/);
	const rows = r.summary.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Fails') && !l.startsWith('| ---'));
	assert.deepEqual(rows, [
		'| **yes** | HIGH | com.squareup.okhttp3:okhttp | 4.9.0 | 4.9.2 | [CVE-2021-0001](https://avd.aquasec.com/nvd/cve-2021-0001) CVE-2021-0001 title |',
		'|  | MEDIUM | com.squareup.okhttp3:okhttp | 4.9.0 | 4.9.2 | [CVE-2021-0003](https://avd.aquasec.com/nvd/cve-2021-0003) CVE-2021-0003 title |',
	]);
});

test('reports a CRITICAL finding with no fixed version without failing', () => {
	const r = check(report({ vulns: [criticalUnfixed] }));
	assert.equal(r.status, 0, r.stdout + r.stderr);
	assert.match(r.summary, /\*\*0 of 1 findings fail the job\.\*\*/);
	assert.match(r.summary, /^\|  \| CRITICAL \| com\.example:lib \| 1\.0 \|  \| /m);
});

test('fails on a finding with no fixed version when sca_fail_unfixed is on', () => {
	const r = check(report({ vulns: [criticalUnfixed] }), { FAIL_UNFIXED: 'true' });
	assert.equal(r.status, 1, r.stdout + r.stderr);
	assert.match(r.summary, /Findings at HIGH, CRITICAL fail the job\./);
});

test('only reports when sca_fail_severities is empty', () => {
	const r = check(report({ vulns: [high] }), { FAIL_SEVERITIES: '' });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	assert.match(r.summary, /Nothing fails the job: report only\./);
});

test('accepts lower case and spaces in sca_fail_severities', () => {
	const r = check(report({ vulns: [medium] }), { FAIL_SEVERITIES: 'medium, high' });
	assert.equal(r.status, 1, r.stdout + r.stderr);
	assert.match(r.summary, /Findings at MEDIUM, HIGH that have a fixed version fail the job\./);
});

test('rejects a severity it does not know', () => {
	const r = check(report({ vulns: [high] }), { FAIL_SEVERITIES: 'HIGH,SEVERE' });
	assert.equal(r.status, 1);
	assert.match(r.stdout, /::error::sca_fail_severities has 'SEVERE'\./);
	assert.equal(r.summary, '');
});

test('lists suppressed findings with their statements, and warns about one without', () => {
	const r = check(
		report({
			ignored: [
				suppressed(high, 'Not reachable: the SDK never calls | parses that'),
				suppressed(vuln({ id: 'CVE-2021-0004', severity: 'LOW' })),
			],
		}),
	);
	assert.equal(r.status, 0, r.stdout + r.stderr);
	assert.match(r.summary, /No known vulnerabilities\./);
	assert.match(r.summary, /Suppressed in `\.trivyignore\.yaml` \(2\):/);
	assert.ok(r.summary.includes('| HIGH | com.squareup.okhttp3:okhttp | CVE-2021-0001 | Not reachable: the SDK never calls \\| parses that |'), r.summary);
	assert.match(r.stdout, /::warning title=Dependency scan::1 suppressed finding\(s\) in \.trivyignore\.yaml have no statement\./);
});

test('keeps a table row on one line when a title has a newline or a pipe', () => {
	const r = check(report({ vulns: [vuln({ id: 'CVE-2021-0005', severity: 'LOW', title: 'two\nlines | here' })] }));
	assert.equal(r.status, 0, r.stdout + r.stderr);
	assert.ok(r.summary.includes(') two lines \\| here |'), r.summary);
});

test('counts a vulnerability reported twice for the same package once', () => {
	const r = check(report({ vulns: [high, { ...high }] }));
	assert.equal(r.status, 1);
	assert.match(r.summary, /\*\*1 of 1 findings fail the job\.\*\*/);
});
