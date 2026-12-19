import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckSquare, ClipboardCheck, Square } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import type { BadgeTone } from '../components/common/StatusBadge';
import { MOCK_LICENCES } from '../data/mockAdminData';
import type {
  LicenceApplicationStatus,
  LicenceRecord,
  RetestStatus,
  TestResult,
} from '../types/admin';

const APP_TONE: Record<LicenceApplicationStatus, BadgeTone> = {
  Submitted: 'slate',
  Verified: 'sky',
  'Test Scheduled': 'amber',
  Approved: 'emerald',
};

const RESULT_TONE: Record<TestResult, BadgeTone> = {
  Pending: 'slate',
  Passed: 'emerald',
  Failed: 'rose',
};

export default function LicenceTracking() {
  const [records, setRecords] = useState<LicenceRecord[]>(MOCK_LICENCES);
  const [search, setSearch] = useState('');
  const [appFilter, setAppFilter] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');

  const [selected, setSelected] = useState<LicenceRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((item) => {
      const matchesSearch =
        !q ||
        item.learnerName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q);
      const matchesApp =
        appFilter === 'all' || item.applicationStatus === appFilter;
      const matchesResult =
        resultFilter === 'all' || item.testResult === resultFilter;
      return matchesSearch && matchesApp && matchesResult;
    });
  }, [records, search, appFilter, resultFilter]);

  const handleToggleDocument = (docLabel: string) => {
    if (!selected) return;
    const updatedDocs = selected.documents.map((doc) =>
      doc.label === docLabel ? { ...doc, submitted: !doc.submitted } : doc
    );
    setSelected({ ...selected, documents: updatedDocs });
  };

  const handleSaveSelected = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected) return;
    setRecords((prev) =>
      prev.map((item) => (item.id === selected.id ? selected : item))
    );
    setSelected(null);
  };

  const columns: TableColumn<LicenceRecord>[] = [
    {
      key: 'learner',
      header: 'Learner & Licence Type',
      render: (item) => (
        <div>
          <p className="font-medium text-[#0F172A]">
            {item.learnerName}{' '}
            <span className="ml-1 text-xs font-normal text-slate-400">
              {item.id}
            </span>
          </p>
          <p className="text-xs text-slate-500">
            {item.licenceType} · Applied {item.applicationDate}
          </p>
        </div>
      ),
    },
    {
      key: 'appStatus',
      header: 'Application',
      render: (item) => (
        <StatusBadge
          label={item.applicationStatus}
          tone={APP_TONE[item.applicationStatus]}
          dot
        />
      ),
    },
    {
      key: 'testSchedule',
      header: 'Test & Re-test',
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell',
      render: (item) => (
        <div>
          <p className="text-xs font-medium text-[#0F172A]">{item.testDate}</p>
          <p className="text-[11px] text-slate-400">
            Re-test: {item.retestStatus}
          </p>
        </div>
      ),
    },
    {
      key: 'result',
      header: 'Test Result',
      render: (item) => (
        <StatusBadge
          label={item.testResult}
          tone={RESULT_TONE[item.testResult]}
        />
      ),
    },
    {
      key: 'expiry',
      header: 'Expiry',
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden sm:table-cell text-xs text-slate-500',
      render: (item) => item.licenceExpiry,
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      render: (item) => (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setSelected(item)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Manage</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Licence Tracking"
        description="Track licence applications, test schedules, results, re-tests, and document checklists."
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by learner name or record ID..."
        filters={
          <>
            <select
              value={appFilter}
              onChange={(e) => setAppFilter(e.target.value)}
              aria-label="Filter by application status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
            >
              <option value="all">All Applications</option>
              <option value="Submitted">Submitted</option>
              <option value="Verified">Verified</option>
              <option value="Test Scheduled">Test Scheduled</option>
              <option value="Approved">Approved</option>
            </select>

            <select
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
              aria-label="Filter by test result"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
            >
              <option value="all">All Test Results</option>
              <option value="Pending">Pending</option>
              <option value="Passed">Passed</option>
              <option value="Failed">Failed</option>
            </select>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(item) => item.id}
        emptyTitle="No licence records found"
      />

      {/* Manage Licence Record & Document Checklist Modal */}
      <Modal
        isOpen={Boolean(selected)}
        title={selected ? `${selected.learnerName} · ${selected.id}` : 'Manage Licence'}
        subtitle={selected ? `${selected.licenceType} · Applied ${selected.applicationDate}` : undefined}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <form onSubmit={handleSaveSelected} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-[#0F172A]">
                  Application Status
                </label>
                <select
                  value={selected.applicationStatus}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      applicationStatus: e.target
                        .value as LicenceApplicationStatus,
                    })
                  }
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                >
                  <option value="Submitted">Submitted</option>
                  <option value="Verified">Verified</option>
                  <option value="Test Scheduled">Test Scheduled</option>
                  <option value="Approved">Approved</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A]">
                  Test Schedule Date
                </label>
                <input
                  type="text"
                  value={selected.testDate}
                  onChange={(e) =>
                    setSelected({ ...selected, testDate: e.target.value })
                  }
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A]">
                  Test Result
                </label>
                <select
                  value={selected.testResult}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      testResult: e.target.value as TestResult,
                    })
                  }
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                >
                  <option value="Pending">Pending</option>
                  <option value="Passed">Passed</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A]">
                  Re-test Status
                </label>
                <select
                  value={selected.retestStatus}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      retestStatus: e.target.value as RetestStatus,
                    })
                  }
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                >
                  <option value="Not Required">Not Required</option>
                  <option value="Eligible">Eligible</option>
                  <option value="Scheduled">Scheduled</option>
                </select>
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-[#0F172A]">
                Document Checklist
              </p>
              <div className="mt-2 space-y-2">
                {selected.documents.map((doc) => (
                  <button
                    key={doc.label}
                    type="button"
                    onClick={() => handleToggleDocument(doc.label)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-left text-sm hover:border-[#0D9488]/40 cursor-pointer"
                  >
                    <span className="font-medium text-[#0F172A]">
                      {doc.label}
                    </span>
                    {doc.submitted ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckSquare className="h-4 w-4" />
                        Submitted
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                        <Square className="h-4 w-4" />
                        Missing
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F766E] cursor-pointer"
              >
                Save Record
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
