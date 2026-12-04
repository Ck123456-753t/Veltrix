import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

import { config } from '../../config/env.js';
import {
  connectDatabase,
  disconnectDatabase
} from '../../database/connection.js';
import { bootstrapPlatformOwner } from './platform-owner.bootstrap.js';

async function askHiddenPassword(): Promise<string> {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Run this command from an interactive terminal');
  }

  return new Promise((resolve, reject) => {
    let password = '';

    stdout.write('Owner password (input hidden): ');

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };

    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Bootstrap cancelled'));
          return;
        }

        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(password);
          return;
        }

        if (character === '\u007f' || character === '\b') {
          password = password.slice(0, -1);
          continue;
        }

        if (character >= ' ') {
          password += character;
        }
      }
    };

    stdin.on('data', onData);
  });
}

async function main(): Promise<void> {
  const prompt = createInterface({
    input: stdin,
    output: stdout
  });

  try {
    stdout.write('\nVELTRIX PLATFORM OWNER BOOTSTRAP\n');
    stdout.write('This creates the first global platform owner.\n\n');

    const displayName = await prompt.question('Owner display name: ');
    const email = await prompt.question('Owner email: ');
    prompt.close();

    const password = await askHiddenPassword();
    const confirmation = await askHiddenPasswordAgain();

    if (password !== confirmation) {
      throw new Error('Passwords do not match');
    }

    await connectDatabase(config);

    const owner = await bootstrapPlatformOwner({
      displayName,
      email,
      password
    });

    stdout.write('\nPlatform owner created successfully.\n');
    stdout.write(`Email: ${owner.email}\n`);
    stdout.write(`Role: ${owner.role}\n`);
    stdout.write(`Permissions: ${owner.permissions.length}\n`);
    stdout.write('Keep the password secure. It cannot be retrieved.\n');
  } finally {
    prompt.close();
    await disconnectDatabase();
  }
}

async function askHiddenPasswordAgain(): Promise<string> {
  return new Promise((resolve, reject) => {
    let password = '';

    stdout.write('Confirm owner password (input hidden): ');

    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      reject(new Error('Run this command from an interactive terminal'));
      return;
    }

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };

    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Bootstrap cancelled'));
          return;
        }

        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(password);
          return;
        }

        if (character === '\u007f' || character === '\b') {
          password = password.slice(0, -1);
          continue;
        }

        if (character >= ' ') {
          password += character;
        }
      }
    };

    stdin.on('data', onData);
  });
}

main().catch(error => {
  console.error('\nPlatform owner bootstrap failed:', error.message);
  process.exitCode = 1;
});
