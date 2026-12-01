"use client";

import React, {useMemo, useRef, useState} from 'react';
import {FaTrash, FaFolderOpen, FaFileAlt, FaClipboardList, FaBolt, FaChevronDown, FaChevronUp} from 'react-icons/fa';
import {FaBoxArchive, FaXmark, FaThumbtack, FaThumbtackSlash} from 'react-icons/fa6';
import styles from './SurveysViewer.module.css';
import SurveyUploader from './SurveyUploader';
import { formatDate } from '@/app/utils/dateTimeUtils';
import { useSurveyFiles } from '@/app/hooks/useSurveyFiles';
import { useSurveyReader } from '@/app/hooks/useSurveyReader';
import SurveySheet from './SurveySheet';
import { SurveyFile } from '@/app/types/survey';
import {useSurveyEditor} from "@/app/hooks/useSurveyEditor";
import EditorStatusBar from "@/app/components/EditorStatusBar";
import {useExcelExporter} from "@/app/hooks/useExcelExporter";
import {useSurveyReportInformation} from "@/app/hooks/useSurveyReportInformation";
import {useAnomalyReport} from "@/app/hooks/useAnomalyReport";
import {getSurveyDisplayName} from "@/app/utils/surveyNameUtils";
import ProjectsArranger from "@/app/components/ProjectsArranger";
import {useProjects} from "@/app/hooks/useProjects";
import {usePinnedProjects} from "@/app/hooks/usePinnedProjects";
import {FaFolderTree} from "react-icons/fa6";
import {DBProject} from "@/app/types/dbTypes";
import LinkToProjectPopover from "@/app/components/LinkToProjectPopover";
import ProjectSummaryPopover from "@/app/components/ProjectSummaryPopover";
import ProjectReportPopover from "@/app/components/ProjectReportPopover";
import TestPointsReportPopover from "@/app/components/TestPointsReportPopover";
import CommentsListPopover from "@/app/components/CommentsListPopover";

interface SurveysViewerProps {
    onSurveySelected: (surveyFile: SurveyFile | null) => void;
    shouldFocus: boolean;
    onShouldFocusDistanceChanges: (shouldFocus: boolean) => void;
    shouldShowMapPoints: boolean;
    onShouldShowMapPointsChanges: (shouldShowPointsOnMap: boolean) => void;
}

interface LinkToProjectPopoverState {
    top: number;
    left: number;
    file: SurveyFile;
    currentSelectedProject?: DBProject;
}

interface ProjectSummaryPopoverState {
    top: number;
    left: number;
    project: DBProject;
    fileCount: number;
}

interface ProjectReportPopoverState {
    top: number;
    left: number;
    project: DBProject;
}

const SurveysViewer: React.FC<SurveysViewerProps> = ({
  onSurveySelected,
  onShouldFocusDistanceChanges,
  shouldFocus,
  shouldShowMapPoints,
  onShouldShowMapPointsChanges
 }) => {
  const {projects, archive} = useProjects();
  const {pinnedIds, pin, unpin} = usePinnedProjects();
  const { files: originalFiles, isLoading, isUploading, error: surveyFilesError, getFile, uploadFile, deleteFile } = useSurveyFiles();
  const [selectedOriginalFile, setSelectedOriginalFile] = React.useState<SurveyFile | null>(null);
  const { survey: originalSurvey, isLoading: isReading, error: surveyReaderError } = useSurveyReader(selectedOriginalFile);
  const { editedSurvey, saveEditedSurvey , isChanged, editedFileExists, isUpdating, editLocally} = useSurveyEditor(selectedOriginalFile, originalSurvey);
  const { exportToExcel, isExporting } = useExcelExporter();
  const { reportInfo: selectedFileReportInfo } = useSurveyReportInformation(selectedOriginalFile?.name);
  const { anomalyReport } = useAnomalyReport(selectedOriginalFile);
  const [rescanTrigger, setRescanTrigger] = useState(0);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [showArchive, setShowArchive] = useState(false);

  const togglePin = (e: React.MouseEvent, projectId: string) => {
    e.stopPropagation();
    if (pinnedIds.includes(projectId)) unpin(projectId);
    else pin(projectId);
  };

  const toggleProject = (projectName: string) => {
    setExpandedProjects(prev => {
      const next = new Set(prev);
      if (next.has(projectName)) next.delete(projectName);
      else next.add(projectName);
      return next;
    });
  };
  const [commentsPopover, setCommentsPopover] = useState<{ top: number; right: number } | null>(null);
  const commentsBtnRef = useRef<HTMLButtonElement>(null);
  const [linkToProjectPopover, setLinkToProjectPopover] = useState<LinkToProjectPopoverState | null>(null);
  const [projectSummaryPopover, setProjectSummaryPopover] = useState<ProjectSummaryPopoverState | null>(null);
  const [projectReportPopover, setProjectReportPopover] = useState<ProjectReportPopoverState | null>(null);
  const [testPointsReportPopover, setTestPointsReportPopover] = useState<ProjectReportPopoverState | null>(null);

  const filesByProjects = useMemo(() => {
      return projects.map((project) => ({
          project: project,
          projectFiles: originalFiles.filter((file) =>
              (project.projectFiles.some((pf) => pf.path === file.path)))
      }));
  },[projects, originalFiles]);

  const activeFilesByProjects = useMemo(() => {
    const active = filesByProjects.filter(p => !p.project.archived);
    const pinned = pinnedIds
      .map(id => active.find(p => p.project.id === id))
      .filter(Boolean) as typeof active;
    const unpinned = active.filter(p => !pinnedIds.includes(p.project.id)).sort((a, b) => a.project.projectName.localeCompare(b.project.projectName));
    return [...pinned, ...unpinned];
  }, [filesByProjects, pinnedIds]);
  const archivedFilesByProjects = useMemo(() => filesByProjects.filter(p => p.project.archived).sort((a, b) => a.project.projectName.localeCompare(b.project.projectName)), [filesByProjects]);

  const filesWithoutProject = useMemo(() => {
      return originalFiles.filter((file) => !filesByProjects.some((projectWithFiles) => projectWithFiles.projectFiles.some((pf) => pf.path === file.path)));
  },[filesByProjects, originalFiles]);

  const handleOpenFile = (fileName: string) => {
    const fileToOpen = getFile(fileName);
    if (fileToOpen) {
      setSelectedOriginalFile(fileToOpen);
      onSurveySelected(fileToOpen);
    }
  };

  const handleCloseFile = () => {
    setSelectedOriginalFile(null);
    onShouldFocusDistanceChanges(false);
    onShouldShowMapPointsChanges(false);
    onSurveySelected(null)
  };

  const handleDelete = async (fileName: string) => {
    if (window.confirm(`Are you sure you want to delete ${fileName}?`)) {
      await deleteFile(fileName);
    }
  };

    const handleLinkToProject = async (e: React.MouseEvent<HTMLButtonElement>, file: SurveyFile, project?: DBProject) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setLinkToProjectPopover({
            file: file,
            currentSelectedProject: project,
            top: rect.top + window.scrollY,
            left: rect.left + window.scrollX + rect.width,
        });
    };

  const handleFocusCheckboxChanges = (e: React.ChangeEvent<HTMLInputElement>) => {
      onShouldFocusDistanceChanges(e.target.checked);
  };

    const handleShowMapPointsCheckboxChanges = (e: React.ChangeEvent<HTMLInputElement>) => {
        onShouldShowMapPointsChanges(e.target.checked);
    };

  const handleProjectSummary = (e: React.MouseEvent<HTMLButtonElement>, project: DBProject, fileCount: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setProjectSummaryPopover({
      project: project,
      fileCount: fileCount,
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX + rect.width,
    });
  };

  const handleProjectReport = (e: React.MouseEvent<HTMLButtonElement>, project: DBProject) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setProjectReportPopover({
      project,
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX + rect.width,
    });
  };

  const handleTestPointsReport = (e: React.MouseEvent<HTMLButtonElement>, project: DBProject) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTestPointsReportPopover({
      project,
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX + rect.width,
    });
  };

  if (isReading || (originalSurvey && !editedSurvey)) {
    return <div className={styles.loading}>Reading survey...</div>;
  }

  if (surveyReaderError) {
    return (
      <div className={styles.errorContainer}>
          <button onClick={handleCloseFile} className={styles.closeButton}>Back to Surveys</button>
          <div className={styles.error}>{surveyReaderError}</div>
      </div>
    );
  }

  if (originalSurvey && editedSurvey) {
    return (
      <div className={styles.sheetContainer}>
        <button onClick={handleCloseFile} className={styles.closeButton}>Back to Surveys</button>
        <span> Focus on distance: </span><input type={"checkbox"} checked={shouldFocus} onChange={handleFocusCheckboxChanges}/>
        <span> Show map points: </span><input type={"checkbox"} checked={shouldShowMapPoints} onChange={handleShowMapPointsCheckboxChanges}/>
        <EditorStatusBar
            isEditedFileExist={editedFileExists}
            unsavedChangesExists={isChanged}
            isUpdating={isUpdating}
            isExporting={isExporting}
            isAnomalyReportExist={anomalyReport != null}
            onSave={() => {
                if (anomalyReport && !window.confirm('This survey has an approved anomaly report. Saving changes may invalidate it. Continue?')) return;
                saveEditedSurvey();
                setRescanTrigger(t => t + 1);
            }}
            onExportToExcel={() => exportToExcel(
                editedSurvey,
                originalSurvey.surveyInfo,
                originalSurvey.surveyDataHeaders,
                originalSurvey.dcpDataHeaders,
                getSurveyDisplayName(selectedFileReportInfo?.projectName, selectedOriginalFile?.name) || "survey"
            )}
        />
        <SurveySheet
            originalSurvey={originalSurvey}
            editedSurvey={editedSurvey}
            surveyFileName={selectedOriginalFile?.name || ''}
            shouldFocus={shouldFocus}
            rescanTrigger={rescanTrigger}
            onEdit={editLocally}
        />
        <div className={styles.commentsButtonContainer}>
          <button
            ref={commentsBtnRef}
            className={styles.commentsListBtn}
            onClick={() => {
              if (commentsPopover) { setCommentsPopover(null); return; }
              const rect = commentsBtnRef.current?.getBoundingClientRect();
              if (!rect) return;
              setCommentsPopover({ top: rect.top - 60 , right: window.innerWidth - rect.left});
            }}
          >
            Comments
          </button>
        </div>
        {commentsPopover && (
          <CommentsListPopover
            surveyData={editedSurvey.surveyData}
            anchorTop={commentsPopover.top}
            anchorRight={commentsPopover.right}
            onClose={() => setCommentsPopover(null)}
          />
        )}
      </div>
    );
  }

  const FileTr = ({file, project}: {file: SurveyFile, project?: DBProject}) => {
    return (
      <tr key={file.name} className={styles.fileRow}>
          <td>{file.name}</td>
          <td>{formatDate(file.uploadedAt)}</td>
          <td className={styles.actionsCell}>
              <div className={styles.actionsContainer}>
                  <button
                      onClick={() => handleOpenFile(file.name)}
                      className={styles.openButton}
                      title={`Open ${file.name}`}
                  >
                      <FaFolderOpen className={styles.openIcon} />
                      <span>Open</span>
                  </button>
                  <button
                      onClick={(e) => handleLinkToProject(e, file, project)}
                      className={styles.addToProjectButton}
                      title={`Delete ${file.name}`}
                  >
                      <FaFolderTree className={styles.addToProjectIcon} />
                  </button>
                  <button
                      onClick={() => handleDelete(file.name)}
                      className={styles.deleteButton}
                      title={`Delete ${file.name}`}
                  >
                      <FaTrash className={styles.deleteIcon} />
                      <span>Delete</span>
                  </button>
              </div>
          </td>
      </tr>
    );
  }

  return (<>
    <div className={styles.container}>
      <div className={styles.header}>
        <h2>Surveys</h2>
        <ProjectsArranger />
        <SurveyUploader
          isUploading={isUploading}
          error={surveyFilesError}
          uploadFile={uploadFile}
        />
      </div>

      <div className={styles.errorContainer}>
        {surveyFilesError &&
          <div className={styles.error}>{surveyFilesError}</div>
        }
      </div>
      <div className={styles.filesList}>
        {isLoading ? (
          <div className={styles.loading}>Loading surveys...</div>
        ) : originalFiles.length === 0 ? (
          <div className={styles.emptyState}>No surveys uploaded yet</div>
        ) : (
          <table className={styles.filesTable}>
            <thead>
              <tr>
                <th>File Name</th>
                <th>Uploaded At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {activeFilesByProjects.map((projectWithFiles) => {
                const isExpanded = expandedProjects.has(projectWithFiles.project.projectName);
                return (
                  <React.Fragment key={projectWithFiles.project.projectName+"_section"}>
                  <tr key={projectWithFiles.project.projectName} className={styles.projectSection} onClick={() => toggleProject(projectWithFiles.project.projectName)} style={{cursor: 'pointer'}}>
                    <td>
                      <div className={styles.projectNameContainer}>
                        <button
                          className={pinnedIds.includes(projectWithFiles.project.id) ? styles.pinButtonActive : styles.pinButtonIcon}
                          title={pinnedIds.includes(projectWithFiles.project.id) ? "Unpin project" : "Pin project to top"}
                          onClick={(e) => togglePin(e, projectWithFiles.project.id)}
                        >
                          {pinnedIds.includes(projectWithFiles.project.id) ? (
                            <>
                              <span className={styles.pinIconDefault}><FaThumbtack /></span>
                              <span className={styles.pinIconHover}><FaThumbtackSlash /></span>
                            </>
                          ) : (
                            <FaThumbtack />
                          )}
                        </button>
                        {isExpanded ? <FaChevronUp className={styles.chevronIcon} /> : <FaChevronDown className={styles.chevronIcon} />}
                        <span>{projectWithFiles.project.projectName}</span>
                      </div>
                    </td>
                    <td/>
                    <td className={styles.actionsCell} onClick={(e) => e.stopPropagation()}>
                      <div className={styles.projectActionsContainer}>
                        <div className={styles.projectActionsRow}>
                          <button
                            onClick={(e) => handleProjectSummary(e, projectWithFiles.project, projectWithFiles.projectFiles.length)}
                            className={styles.projectSummaryButton}
                            title={`View summary for ${projectWithFiles.project.projectName}`}
                          >
                            <FaFileAlt className={styles.summaryIcon} />
                            <span>Summary</span>
                          </button>
                          <button
                            onClick={(e) => handleProjectReport(e, projectWithFiles.project)}
                            className={styles.projectSummaryButton}
                            title={`View report for ${projectWithFiles.project.projectName}`}
                          >
                            <FaClipboardList className={styles.summaryIcon} />
                            <span>Anomaly Report</span>
                          </button>
                        </div>
                        <div className={styles.projectActionsRow}>
                          <button
                            onClick={(e) => handleTestPointsReport(e, projectWithFiles.project)}
                            className={styles.projectSummaryButton}
                            title={`View test points report for ${projectWithFiles.project.projectName}`}
                          >
                            <FaBolt className={styles.summaryIcon} />
                            <span>Test Points</span>
                          </button>
                          <button
                            onClick={() => archive(projectWithFiles.project.id, true)}
                            className={styles.archiveButton}
                            title={`Archive ${projectWithFiles.project.projectName}`}
                          >
                            <FaBoxArchive className={styles.summaryIcon} />
                            <span>Archive</span>
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                 {isExpanded && projectWithFiles.projectFiles.map((file) => (
                     <FileTr file={file} project={projectWithFiles.project} key={file.name}/>
                ))}
                  </React.Fragment>
                );
              })}
              <tr className={styles.separatorRow}><td>No project assigned</td><td/><td/></tr>
              {filesWithoutProject.map((file) => (
                  <FileTr file={file} key={file.name}/>
              ))}
              {archivedFilesByProjects.length > 0 && (
                <>
                  <tr className={styles.archiveSectionRow} onClick={() => setShowArchive(a => !a)} style={{cursor: 'pointer'}}>
                    <td>
                      <div className={styles.projectNameContainer}>
                        <FaBoxArchive className={styles.archiveSectionIcon} />
                        <span>Archived Projects ({archivedFilesByProjects.length})</span>
                        {showArchive ? <FaChevronUp className={styles.chevronIcon} /> : <FaChevronDown className={styles.chevronIcon} />}
                      </div>
                    </td>
                    <td/><td/>
                  </tr>
                  {showArchive && archivedFilesByProjects.map((projectWithFiles) => {
                    const isExpanded = expandedProjects.has(projectWithFiles.project.projectName);
                    return (
                      <React.Fragment key={projectWithFiles.project.projectName+"_archived_section"}>
                        <tr className={styles.archivedProjectSection} onClick={() => toggleProject(projectWithFiles.project.projectName)} style={{cursor: 'pointer'}}>
                          <td>
                            <div className={styles.projectNameContainer}>
                              {isExpanded ? <FaChevronUp className={styles.chevronIcon} /> : <FaChevronDown className={styles.chevronIcon} />}
                              <span>{projectWithFiles.project.projectName}</span>
                            </div>
                          </td>
                          <td/>
                          <td className={styles.actionsCell} onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => archive(projectWithFiles.project.id, false)}
                              className={styles.unarchiveButton}
                              title={`Unarchive ${projectWithFiles.project.projectName}`}
                            >
                              <span className={styles.unarchiveIconStack}>
                                <FaBoxArchive className={styles.summaryIcon} />
                                <FaXmark className={styles.unarchiveXmark} />
                              </span>
                              <span>Unarchive</span>
                            </button>
                          </td>
                        </tr>
                        {isExpanded && projectWithFiles.projectFiles.map((file) => (
                          <FileTr file={file} project={projectWithFiles.project} key={file.name}/>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
    {linkToProjectPopover && <LinkToProjectPopover
        onClose={() => setLinkToProjectPopover(null)}
        top={linkToProjectPopover.top}
        left={linkToProjectPopover.left}
        file={linkToProjectPopover.file}
        currentSelectedProject={linkToProjectPopover.currentSelectedProject}
    />}
    {projectSummaryPopover && <ProjectSummaryPopover
        onClose={() => setProjectSummaryPopover(null)}
        top={projectSummaryPopover.top}
        left={projectSummaryPopover.left}
        project={projectSummaryPopover.project}
        fileCount={projectSummaryPopover.fileCount}
    />}
    {projectReportPopover && <ProjectReportPopover
        onClose={() => setProjectReportPopover(null)}
        top={projectReportPopover.top}
        left={projectReportPopover.left}
        project={projectReportPopover.project}
    />}
    {testPointsReportPopover && <TestPointsReportPopover
        onClose={() => setTestPointsReportPopover(null)}
        top={testPointsReportPopover.top}
        left={testPointsReportPopover.left}
        project={testPointsReportPopover.project}
    />}
  </>);
};

export default SurveysViewer;
