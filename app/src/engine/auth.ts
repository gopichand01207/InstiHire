import { CompanyRole, PocAccount, PortalSession, StudentProfile } from '../types/placement';

export interface AuthResult {
  session: PortalSession | null;
  error?: string;
}

export interface CompanyCredentialPreview {
  roleId: string;
  company: string;
  roleTitle: string;
  recruiterEmail: string;
  accessCode: string;
}

export function getCompanyCredentials(roles: CompanyRole[]): CompanyCredentialPreview[] {
  return roles.map((role) => {
    const slug = role.id.split('-')[0];
    return {
      roleId: role.id,
      company: role.company,
      roleTitle: role.roleTitle,
      recruiterEmail: `campus@${slug}.com`,
      accessCode: `${slug.toUpperCase()}2026`,
    };
  });
}

export function authenticateStudent(
  students: StudentProfile[],
  identifier: string,
  password: string
): AuthResult {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) {
    return { session: null, error: 'Enter your IITM Roll Number or Smail ID.' };
  }
  if (!password.trim()) {
    return { session: null, error: 'Enter your password (or use 1-click demo sign-in).' };
  }

  const match = students.find(
    (s) =>
      s.rollNumber.toLowerCase() === normalized ||
      s.id.toLowerCase() === normalized ||
      s.smail.toLowerCase() === normalized ||
      s.gmail.toLowerCase() === normalized
  );

  if (!match) {
    return {
      session: null,
      error: `No student record found for "${identifier.trim()}". Try ME19B089 or CS21B014.`,
    };
  }

  return {
    session: {
      role: 'student',
      studentId: match.id,
      loggedInAtIso: new Date().toISOString(),
    },
  };
}

export function authenticateCompany(
  roles: CompanyRole[],
  roleIdOrEmail: string,
  accessCode: string
): AuthResult {
  const normalized = roleIdOrEmail.trim().toLowerCase();
  if (!normalized) {
    return { session: null, error: 'Select a company or enter your recruiter email.' };
  }
  if (!accessCode.trim()) {
    return { session: null, error: 'Enter your recruiter access code.' };
  }

  const creds = getCompanyCredentials(roles);
  const match = creds.find(
    (c) =>
      c.roleId.toLowerCase() === normalized ||
      c.recruiterEmail.toLowerCase() === normalized ||
      c.company.toLowerCase() === normalized
  );

  if (!match) {
    return {
      session: null,
      error: `No registered recruiter portal found for "${roleIdOrEmail.trim()}".`,
    };
  }

  return {
    session: {
      role: 'company',
      roleId: match.roleId,
      companyName: match.company,
      recruiterEmail: match.recruiterEmail,
      loggedInAtIso: new Date().toISOString(),
    },
  };
}

export function authenticatePoc(
  emailOrId: string,
  passcode: string,
  pocs: PocAccount[] = []
): AuthResult {
  const trimmed = emailOrId.trim().toLowerCase();
  if (!trimmed) {
    return { session: null, error: 'Enter your Placement PoC email or ID.' };
  }
  if (!passcode.trim()) {
    return { session: null, error: 'Enter your PoC passcode.' };
  }

  const matchedPoc = pocs.find(
    (p) =>
      p.email.toLowerCase() === trimmed ||
      p.rollNumber.toLowerCase() === trimmed ||
      p.id.toLowerCase() === trimmed
  );

  if (matchedPoc) {
    if (passcode.trim() !== matchedPoc.passcode) {
      return {
        session: null,
        error: `Invalid passcode for ${matchedPoc.name}. Demo passcode: ${matchedPoc.passcode}`,
      };
    }
    return {
      session: {
        role: 'poc',
        pocName: matchedPoc.name,
        pocEmail: matchedPoc.email,
        loggedInAtIso: new Date().toISOString(),
      },
    };
  }

  if (trimmed === 'poc.coord@smail.iitm.ac.in') {
    return {
      session: {
        role: 'poc',
        pocName: 'IITM Placement PoC Coordinator',
        pocEmail: trimmed,
        loggedInAtIso: new Date().toISOString(),
      },
    };
  }

  return {
    session: null,
    error: `No PoC account found for "${emailOrId.trim()}". Select one of the 5 PoCs on the right.`,
  };
}

export const ADMIN_DEMO_CREDENTIALS = {
  email: 'admin@placement.iitm.ac.in',
  passcode: 'ADMIN2026',
};

export function authenticateAdmin(email: string, passcode: string): AuthResult {
  const trimmedEmail = email.trim().toLowerCase();
  const trimmedPass = passcode.trim();
  if (!trimmedEmail) {
    return { session: null, error: 'Enter your System Admin email.' };
  }
  if (!trimmedPass) {
    return { session: null, error: 'Enter your Admin master passcode.' };
  }
  if (trimmedPass !== ADMIN_DEMO_CREDENTIALS.passcode) {
    return {
      session: null,
      error: `Invalid Admin passcode. Use demo key "${ADMIN_DEMO_CREDENTIALS.passcode}".`,
    };
  }

  return {
    session: {
      role: 'admin',
      adminName: 'Placement System Administrator',
      adminEmail: trimmedEmail,
      loggedInAtIso: new Date().toISOString(),
    },
  };
}
