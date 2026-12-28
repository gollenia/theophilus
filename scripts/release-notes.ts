export function releaseNotes(version: string | undefined, changelog: string) {
    if (!version || !/^v\d+\.\d+\.\d+$/.test(version)) return null;

    // Match the same linked level-two heading as the GitHub release workflow.
    const sections = changelog
        .split(/^##[ \t]+/m)
        .slice(1)
        .filter((section) => section.startsWith(`[${version}](`));
    const notes = sections[0]?.split('\n').slice(1).join('\n').trim();
    if (sections.length !== 1 || !notes) throw new Error(`Expected one non-empty CHANGELOG.md section for ${version}`);

    return { version, notes };
}
