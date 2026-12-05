/**
 * Skills Management Page
 * Add, remove, and manage skills with proficiency levels
 */

import React, { useState, useMemo } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import {
  useMySkills,
  useAddSkill,
  useRemoveSkill,
  useSkillsCatalog,
} from '@/hooks/useSkills';
import { useMyJobseekerProfile } from '@/hooks/useProfile';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { X, Plus, Search } from 'lucide-react';
import { ProficiencyLevel, type AddSkillRequest } from '@/api/types/openapi';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { Label } from '@/components/ui/label';
import { ArrowLeft } from 'lucide-react';

export function SkillsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: profile, isLoading: profileLoading } = useMyJobseekerProfile();
  const { data: mySkills = [], isLoading: skillsLoading } = useMySkills();
  const { data: skillsCatalog = [], isLoading: catalogLoading } = useSkillsCatalog();
  const addSkill = useAddSkill();
  const removeSkill = useRemoveSkill();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState<number | null>(null);
  const [proficiencyLevel, setProficiencyLevel] = useState<ProficiencyLevel>(
    ProficiencyLevel.BEGINNER
  );
  // Kept as text so an empty box means "not given" while 0 is still a valid answer.
  const [yearsOfExperience, setYearsOfExperience] = useState('');
  const [removingId, setRemovingId] = useState<number | null>(null);

  // Derived data must be computed before the early returns below (Rules of Hooks).
  const categoryById = useMemo(
    () => new Map(skillsCatalog.map((s: any) => [s.skillId, s.category as string | undefined])),
    [skillsCatalog]
  );

  // Get available skills not yet added, filtered by search
  const filteredSkills = useMemo(() => {
    const mySkillIds = new Set(mySkills.map((s: any) => s.skillId));
    const needle = searchTerm.toLowerCase();
    return skillsCatalog
      .filter((s: any) => !mySkillIds.has(s.skillId))
      .filter((skill: any) =>
        skill.skillName?.toLowerCase().includes(needle) ||
        skill.category?.toLowerCase().includes(needle)
      );
  }, [skillsCatalog, mySkills, searchTerm]);

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (profileLoading || skillsLoading || catalogLoading) {
    return (
      <div className="container mx-auto px-4 py-8 space-y-6">
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="pt-6">
            <p>Please create a jobseeker profile first.</p>
            <Button className="mt-4" onClick={() => navigate('/profile/jobseeker/me')}>
              Go to Profile
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleAddSkill = async () => {
    if (!selectedSkillId) {
      showToast.error('Please select a skill');
      return;
    }

    try {
      await addSkill.mutateAsync({
        skillId: selectedSkillId,
        proficiencyLevel,
        yearsOfExperience: yearsOfExperience === '' ? undefined : Number(yearsOfExperience),
      } as AddSkillRequest);
      showToast.success('Skill added');
      setSelectedSkillId(null);
      setProficiencyLevel(ProficiencyLevel.BEGINNER);
      setYearsOfExperience('');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not add that skill'));
    }
  };

  const handleRemoveSkill = async (skillId: number, name: string) => {
    if (!window.confirm(`Remove ${name} from your profile?`)) return;
    setRemovingId(skillId);
    try {
      await removeSkill.mutateAsync(skillId);
      showToast.success('Skill removed');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not remove that skill'));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <Link to="/profile/jobseeker/me" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back to profile
        </Link>
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">Skills</h1>
        <p className="text-muted-foreground">Add and manage your professional skills.</p>
      </div>

      {/* Add Skill Form */}
      <Card>
        <CardHeader>
          <CardTitle>Add New Skill</CardTitle>
          <CardDescription>Search and add skills to your profile</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search skills"
              placeholder="Search skills by name or category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Skill Selection */}
          {/* Always shown: hiding it on "no matches" also hid the skill you'd already chosen. */}
          {(
            <div>
              <Label htmlFor="skill-select" className="mb-2 block">Skill</Label>
              <Select
                value={selectedSkillId?.toString() || ''}
                onValueChange={(value) => setSelectedSkillId(parseInt(value))}
                disabled={filteredSkills.length === 0 && !selectedSkillId}
              >
                <SelectTrigger id="skill-select">
                  <SelectValue placeholder={filteredSkills.length ? 'Choose a skill...' : 'No skills match your search'} />
                </SelectTrigger>
                <SelectContent>
                  {filteredSkills.map((skill: any) => (
                    <SelectItem key={skill.skillId} value={skill.skillId.toString()}>
                      <div>
                        <span>{skill.skillName}</span>
                        {skill.category && (
                          <span className="text-xs text-muted-foreground ml-2">({skill.category})</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Proficiency Level */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="skill-level" className="mb-2 block">Proficiency</Label>
              <Select
                value={proficiencyLevel}
                onValueChange={(value) => setProficiencyLevel(value as ProficiencyLevel)}
              >
                <SelectTrigger id="skill-level">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(ProficiencyLevel).map((level) => (
                    <SelectItem key={level} value={level}>
                      {level.charAt(0) + level.slice(1).toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Years of Experience */}
            <div>
              <Label htmlFor="skill-years" className="mb-2 block">Years of experience</Label>
              <Input
                id="skill-years"
                type="number"
                min="0"
                max="70"
                value={yearsOfExperience}
                onChange={(e) => setYearsOfExperience(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          <Button
            onClick={handleAddSkill}
            disabled={!selectedSkillId || addSkill.isPending}
            className="w-full"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Skill
          </Button>

          {filteredSkills.length === 0 && searchTerm && (
            <p className="text-center text-muted-foreground py-2">
              No skills match “{searchTerm}”.{' '}
              <button className="underline" onClick={() => setSearchTerm('')}>Clear search</button>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Current Skills */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Your Skills ({mySkills.length})</h2>

        {mySkills.length === 0 ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-muted-foreground text-center">No skills added yet. Start by adding one!</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mySkills.map((skill: any) => (
              <Card key={skill.id} className="relative">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{skill.skillName}</h3>
                      {categoryById.get(skill.skillId) && (
                        <p className="text-sm text-muted-foreground">{categoryById.get(skill.skillId)}</p>
                      )}
                      <div className="mt-3 space-y-2">
                        <div>
                          <p className="text-xs text-muted-foreground">Proficiency</p>
                          <Badge variant="secondary" className="mt-1">
                            {skill.proficiencyLevel.charAt(0) +
                              skill.proficiencyLevel.slice(1).toLowerCase()}
                          </Badge>
                        </div>
                        {skill.yearsOfExperience != null && (
                          <div>
                            <p className="text-xs text-muted-foreground">
                              {skill.yearsOfExperience} year{skill.yearsOfExperience !== 1 ? 's' : ''}{' '}
                              experience
                            </p>
                          </div>
                        )}
                        {skill.endorsements != null && (
                          <div>
                            <p className="text-xs text-muted-foreground">{skill.endorsements} endorsements</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveSkill(skill.skillId, skill.skillName)}
                      disabled={removingId === skill.skillId}
                      className="text-destructive"
                      aria-label={`Remove ${skill.skillName}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Skill Categories Info */}
      {skillsCatalog.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Browse by category</CardTitle>
            <CardDescription>Pick a category to filter the skill list above.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from(
                new Set(skillsCatalog.map((s: any) => s.category))
              ).map((category) => (
                <button
                  key={category}
                  className="text-left"
                  onClick={() => {
                    setSearchTerm(category || '');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <Badge variant={searchTerm === category ? 'default' : 'outline'}>{category || 'Other'}</Badge>
                  <p className="text-sm text-muted-foreground mt-1">
                    {skillsCatalog.filter((s: any) => s.category === category).length} skills
                  </p>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
