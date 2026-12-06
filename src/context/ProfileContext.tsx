import React, { createContext, useContext, ReactNode, useEffect, useCallback, useMemo } from 'react';
import { useProfileApi } from '@/hooks/useProfileApi';
import { getToken } from '@/lib/auth';
import { useAuth } from '@/context/AuthContext';
import {
  JobseekerProfileResponse,
  EmployerProfileResponse,
  SkillResponse,
  EducationResponse,
  WorkExperienceResponse,
  CreateJobseekerProfileRequest,
  CreateEmployerProfileRequest,
  CreateSkillRequest,
  CreateEducationRequest,
  CreateWorkExperienceRequest,
} from '@/lib/services/profileService';

// Type aliases for compatibility with existing ProfileContext interface
type JobseekerSkillResponse = SkillResponse;
type AddSkillRequest = CreateSkillRequest;
type AddEducationRequest = CreateEducationRequest;
type AddWorkExperienceRequest = CreateWorkExperienceRequest;
type UpdateJobseekerProfileRequest = Partial<CreateJobseekerProfileRequest>;
type UpdateWorkExperienceRequest = Partial<CreateWorkExperienceRequest>;
type UpdateEducationRequest = Partial<CreateEducationRequest>;



interface ProfileContextType {
  // State
  jobseekerProfile: JobseekerProfileResponse | null;
  employerProfile: EmployerProfileResponse | null;
  workExperience: WorkExperienceResponse[];
  education: EducationResponse[];
  skills: JobseekerSkillResponse[];
  completionPercentage: number;
  loading: boolean;
  error: string | null;

  // Jobseeker Profile operations
  createJobseekerProfile: (data: CreateJobseekerProfileRequest) => Promise<void>;
  updateJobseekerProfile: (data: UpdateJobseekerProfileRequest) => Promise<void>;

  // Employer Profile operations
  createEmployerProfile: (data: CreateEmployerProfileRequest) => Promise<void>;

  // Work Experience operations
  addWorkExperience: (data: AddWorkExperienceRequest) => Promise<void>;
  updateWorkExperience: (experienceId: number, data: UpdateWorkExperienceRequest) => Promise<void>;
  deleteWorkExperience: (experienceId: number) => Promise<void>;

  // Education operations
  addEducation: (data: AddEducationRequest) => Promise<void>;
  updateEducation: (educationId: number, data: UpdateEducationRequest) => Promise<void>;
  deleteEducation: (educationId: number) => Promise<void>;

  // Skills operations
  addSkill: (data: AddSkillRequest) => Promise<void>;
  removeSkill: (skillId: number) => Promise<void>;

  // Utilities
  loadAllData: () => Promise<void>;
  clearError: () => void;
  refreshProfile: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export const ProfileProvider: React.FC<{ children: ReactNode; autoLoad?: boolean }> = ({
  children,
  autoLoad = false,
}) => {
  const profileApi = useProfileApi();
  // useProfileApi() returns a new object on every render (it holds loading state). Callbacks
  // read it through a ref so they stay stable: depending on it directly re-created
  // refreshProfile on each render, and the dashboard's "refresh on visit" effect then
  // refetched the profile in an endless loop.
  const apiRef = React.useRef(profileApi);
  apiRef.current = profileApi;

  // Local state for profile data
  const [jobseekerProfile, setJobseekerProfile] = React.useState<JobseekerProfileResponse | null>(null);
  const [employerProfile, setEmployerProfile] = React.useState<EmployerProfileResponse | null>(null);
  const [workExperience, setWorkExperience] = React.useState<WorkExperienceResponse[]>([]);
  const [education, setEducation] = React.useState<EducationResponse[]>([]);
  const [skills, setSkills] = React.useState<JobseekerSkillResponse[]>([]);
  const [completionPercentage, setCompletionPercentage] = React.useState(0);

  // Reset whenever the signed-in user changes so one user's profile never leaks into
  // the next session on the same browser.
  const { token } = useAuth();
  useEffect(() => {
    setJobseekerProfile(null);
    setEmployerProfile(null);
    setWorkExperience([]);
    setEducation([]);
    setSkills([]);
    setCompletionPercentage(0);
  }, [token]);

  const loadAllData = useCallback(async () => {
    try {
      const token = getToken();
      if (!token) return;

      // Try to load jobseeker profile first
      try {
        const [profile, exp, edu, sk, completion] = await Promise.all([
          apiRef.current.getMyJobseekerProfile(),
          apiRef.current.getMyWorkExperience(),
          apiRef.current.getMyEducation(),
          apiRef.current.getMySkills(),
          apiRef.current.getJobseekerCompletion(),
        ]);

        setJobseekerProfile(profile);
        setWorkExperience(exp);
        setEducation(edu);
        setSkills(sk);
        setCompletionPercentage(completion.percentage);
      } catch (err) {
        // If 404, try employer profile
        if (err.response?.status === 404) {
          // Don't keep showing a previous session's (or deleted) profile.
          setJobseekerProfile(null);
          setWorkExperience([]);
          setEducation([]);
          setSkills([]);
          setCompletionPercentage(0);
          try {
            const empProfile = await apiRef.current.getMyEmployerProfile();
            setEmployerProfile(empProfile);
          } catch (empErr) {
            console.log('No profile found yet');
          }
        }
      }
    } catch (err) {
      console.error('Failed to load profile data:', err);
    }
  }, []);

  // Auto-load profile on mount if enabled
  useEffect(() => {
    if (autoLoad) {
      const token = getToken();
      if (token) {
        loadAllData();
      }
    }
  }, [autoLoad, loadAllData]);

  const createJobseekerProfileCb = useCallback(
    async (data: CreateJobseekerProfileRequest) => {
      const profile = await apiRef.current.createJobseekerProfile(data);
      setJobseekerProfile(profile);
      await loadAllData();
    },
    [loadAllData]
  );

  const updateJobseekerProfileCb = useCallback(
    async (data: UpdateJobseekerProfileRequest) => {
      const profile = await apiRef.current.updateMyJobseekerProfile(data);
      setJobseekerProfile(profile);
      const completion = await apiRef.current.getJobseekerCompletion();
      setCompletionPercentage(completion.percentage);
    },
    []
  );

  const createEmployerProfileCb = useCallback(
    async (data: CreateEmployerProfileRequest) => {
      const profile = await apiRef.current.createEmployerProfile(data);
      setEmployerProfile(profile);
    },
    []
  );

  const addWorkExperienceCb = useCallback(
    async (data: AddWorkExperienceRequest) => {
      await apiRef.current.addWorkExperience(data);
      const exp = await apiRef.current.getMyWorkExperience();
      setWorkExperience(exp);
      const completion = await apiRef.current.getJobseekerCompletion();
      setCompletionPercentage(completion.percentage);
    },
    []
  );

  const updateWorkExperienceCb = useCallback(
    async (experienceId: number, data: UpdateWorkExperienceRequest) => {
      await apiRef.current.updateWorkExperience(experienceId, data);
      const exp = await apiRef.current.getMyWorkExperience();
      setWorkExperience(exp);
    },
    []
  );

  const deleteWorkExperienceCb = useCallback(
    async (experienceId: number) => {
      await apiRef.current.deleteWorkExperience(experienceId);
      setWorkExperience(prev => prev.filter(e => e.experienceId !== experienceId));
    },
    []
  );

  const addEducationCb = useCallback(
    async (data: AddEducationRequest) => {
      await apiRef.current.addEducation(data);
      const edu = await apiRef.current.getMyEducation();
      setEducation(edu);
      const completion = await apiRef.current.getJobseekerCompletion();
      setCompletionPercentage(completion.percentage);
    },
    []
  );

  const updateEducationCb = useCallback(
    async (educationId: number, data: UpdateEducationRequest) => {
      await apiRef.current.updateEducation(educationId, data);
      const edu = await apiRef.current.getMyEducation();
      setEducation(edu);
    },
    []
  );

  const deleteEducationCb = useCallback(
    async (educationId: number) => {
      await apiRef.current.deleteEducation(educationId);
      setEducation(prev => prev.filter(e => e.educationId !== educationId));
    },
    []
  );

  const addSkillCb = useCallback(
    async (data: AddSkillRequest) => {
      await apiRef.current.addSkillToProfile(data);
      const sk = await apiRef.current.getMySkills();
      setSkills(sk);
      const completion = await apiRef.current.getJobseekerCompletion();
      setCompletionPercentage(completion.percentage);
    },
    []
  );

  const removeSkillCb = useCallback(
    async (skillId: number) => {
      await apiRef.current.deleteSkill(skillId);
      setSkills(prev => prev.filter(s => s.id !== skillId));
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    await loadAllData();
  }, [loadAllData]);

  const value = useMemo<ProfileContextType>(
    () => ({
      jobseekerProfile,
      employerProfile,
      workExperience,
      education,
      skills,
      completionPercentage,
      loading: profileApi.loading,
      error: profileApi.error,

      createJobseekerProfile: createJobseekerProfileCb,
      updateJobseekerProfile: updateJobseekerProfileCb,
      createEmployerProfile: createEmployerProfileCb,
      addWorkExperience: addWorkExperienceCb,
      updateWorkExperience: updateWorkExperienceCb,
      deleteWorkExperience: deleteWorkExperienceCb,
      addEducation: addEducationCb,
      updateEducation: updateEducationCb,
      deleteEducation: deleteEducationCb,
      addSkill: addSkillCb,
      removeSkill: removeSkillCb,
      loadAllData,
      clearError: () => {},
      refreshProfile,
    }),
    [
      jobseekerProfile,
      employerProfile,
      workExperience,
      education,
      skills,
      completionPercentage,
      profileApi.loading,
      profileApi.error,
      createJobseekerProfileCb,
      updateJobseekerProfileCb,
      createEmployerProfileCb,
      addWorkExperienceCb,
      updateWorkExperienceCb,
      deleteWorkExperienceCb,
      addEducationCb,
      updateEducationCb,
      deleteEducationCb,
      addSkillCb,
      removeSkillCb,
      loadAllData,
      refreshProfile,
    ]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
};

export const useProfile = (): ProfileContextType => {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }
  return context;
};
