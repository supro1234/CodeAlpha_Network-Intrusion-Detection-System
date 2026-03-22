const { execSync } = require('child_process');
const isElevated = () => {
    try {
        execSync('net session', { stdio: 'ignore' });
        return true;
    } catch (e) {
        return false;
    }
};

if (!isElevated() && process.platform === 'win32') {
    const cwd = process.cwd();
    console.log(`Elevation required. Spawning new Administrator terminal in ${cwd}...`);
    const { spawn } = require('child_process');
    
    // Command to open a new privileged shell, CD to the current dir, and run the dev script
    const command = `Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '${cwd}'; npm run dev" -Verb RunAs`;
    
    spawn('powershell.exe', ['-Command', command], { 
        detached: true, 
        stdio: 'ignore' 
    }).unref();
    
    process.exit(0);
} else {
    const { spawn } = require('child_process');
    console.log("Running in elevated mode ✓");
    // Use npm.cmd for better compatibility on Windows
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const child = spawn(npmCmd, ['run', '_dev'], { 
        stdio: 'inherit',
        shell: true 
    });
    child.on('exit', (code) => process.exit(code));
}
