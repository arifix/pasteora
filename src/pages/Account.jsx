import { ChevronRight, Cloud, LogOut, UserRound } from "lucide-react";
import Sidebar from "../components/Sidebar";

const Account = () => {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-auto">
        <div className="mx-auto w-full max-w-3xl px-6 py-7">
          {/* Header */}
          <div className="mb-7">
            <h1 className="text-lg font-semibold text-slate-900">Account</h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage your Pasteora account and synchronization.
            </p>
          </div>

          {/* Profile */}
          <section className="mb-7">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-600">
                  AK
                </div>

                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Arif Khan
                  </h2>

                  <p className="mt-0.5 text-xs text-slate-500">
                    arif@example.com
                  </p>
                </div>

                <div className="ml-auto flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Local account
                </div>
              </div>
            </div>
          </section>

          {/* Account */}
          <section className="mb-7">
            <SectionTitle title="Account" />

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <AccountSettingRow
                icon={UserRound}
                title="Profile"
                description="Your account information"
              />

              <AccountSettingRow
                icon={Cloud}
                title="Sync"
                description="Keep your snippets available across devices"
              />
            </div>
          </section>

          {/* Danger */}
          <section>
            <SectionTitle title="Account actions" />

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-medium text-slate-900">
                    Sign out
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Sign out of your Pasteora account on this device.
                  </p>
                </div>

                <button
                  type="button"
                  className="rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                >
                  Sign out
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default Account;

function SectionTitle({ title }) {
  return (
    <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
      {title}
    </h2>
  );
}

function AccountSettingRow({ icon: Icon, title, description }) {
  return (
    <button
      type="button"
      className="group flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left last:border-0 hover:bg-slate-50"
    >
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
        <Icon className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-slate-800">{title}</div>

        <div className="mt-0.5 text-xs text-slate-500">{description}</div>
      </div>

      <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:text-slate-500" />
    </button>
  );
}
