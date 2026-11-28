'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, ArrowLeft, Settings } from 'lucide-react';
import { isAdminUser } from '@/lib/storage';

interface SectionDisabledNoticeProps {
  sectionName: string;
}

export function SectionDisabledNotice({ sectionName }: SectionDisabledNoticeProps) {
  const admin = isAdminUser();

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div className="tabletop-card-active rounded-md p-8 text-center space-y-4">
        <div className="flex justify-center">
          <div className="h-12 w-12 rounded-sm bg-[#202730] border border-[#3a4654] flex items-center justify-center text-[#d99b26]">
            <Lock className="h-6 w-6" />
          </div>
        </div>
        <h1 className="text-xl font-black text-white">
          {sectionName} Is Currently Disabled
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
          A site administrator has temporarily turned off the <strong>{sectionName}</strong> section. You can continue playing matches and managing your armies from the main Play screen.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-xs font-black uppercase"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Play</span>
          </Link>
          {admin && (
            <Link
              href="/admin"
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-200 border border-[#3a4654] font-mono text-xs font-bold uppercase"
            >
              <Settings className="h-4 w-4 text-[#d99b26]" />
              <span>Re-enable in Admin</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
